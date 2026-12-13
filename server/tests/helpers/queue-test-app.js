import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

import { createApp } from '../../src/app/app.js';
import { migrate, seed } from '../../src/shared/db/migrations.js';

const STAFF_ID = '00000000-0000-4000-8000-000000000001';
const REPRESENTATIVE_ID = '00000000-0000-4000-8000-000000000002';
const PATIENTS = [
  '10000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000002',
];

export async function createQueueTestApp(t) {
  const { default: pg } = await import('pg');
  const schema = `mq_q310_${randomUUID().replaceAll('-', '')}`;
  assert.match(schema, /^mq_q310_[a-f0-9]{32}$/);

  const admin = new pg.Pool({
    connectionString: process.env.TEST_DATABASE_URL,
    max: 2,
    connectionTimeoutMillis: 5000,
  });
  let pool;
  let app;
  let server;
  let created = false;

  t.after(async () => {
    try {
      if (server) {
        const closed = new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
        server.closeAllConnections();
        await closed;
      }
    } finally {
      try {
        if (app) await app.locals.sessionStore.close();
      } finally {
        try {
          if (pool) await pool.end();
        } finally {
          try {
            // Chỉ xóa schema ngẫu nhiên do bài kiểm thử này tạo.
            if (created) await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
          } finally {
            await admin.end();
          }
        }
      }
    }
  });

  await admin.query(`CREATE SCHEMA "${schema}"`);
  created = true;
  pool = new pg.Pool({
    connectionString: process.env.TEST_DATABASE_URL,
    // Không đọc nhầm bảng public khi một bảng của schema thử bị đổi tên.
    options: `-c search_path=${schema},pg_catalog`,
    application_name: schema,
    max: 12,
    connectionTimeoutMillis: 5000,
  });

  await migrate(pool, fileURLToPath(new URL('../../../database/migrations/', import.meta.url)));
  await seed(pool, fileURLToPath(new URL('../../../database/seeds/', import.meta.url)));
  app = createApp({
    pool,
    config: {
      clientOrigin: 'http://localhost:5173',
      sessionSecret: 'task-3-10-test-only-secret-123456789012345',
      cookieSecure: false,
      sessionSchema: schema,
      noShowTimeoutSeconds: 60,
    },
  });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  async function request(method, path, cookie, body) {
    const headers = { Origin: 'http://localhost:5173' };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    return { status: response.status, body: await response.json() };
  }

  async function login(username) {
    const response = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: 'Demo@12345' }),
      signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 200, 'The seeded test account must log in.');
    const cookie = response.headers.get('set-cookie');
    assert.ok(cookie, 'A real authentication cookie is required.');
    return cookie.split(';')[0];
  }

  // Hai phiên đăng nhập độc lập của cùng tài khoản nhân viên mẫu.
  const staffOne = await login('staff_01');
  const staffTwo = await login('staff_01');
  const representative = await login('rep_a');

  async function fixture(count = 2) {
    assert.ok(Number.isInteger(count) && count >= 0 && count <= PATIENTS.length);
    // Chỉ dọn dữ liệu trong schema riêng; giữ tài khoản và phiên đăng nhập.
    await pool.query(`TRUNCATE "${schema}".ticket_events,
      "${schema}".tickets, "${schema}".queue_sessions`);
    const opened = await request('POST', '/sessions', staffOne);
    assert.equal(opened.status, 201, JSON.stringify(opened.body));
    const sessionId = opened.body.data.sessionId;
    const tickets = [];
    for (const patientId of PATIENTS.slice(0, count)) {
      const issued = await request('POST', '/tickets', representative, {
        sessionId, patientId, requestId: randomUUID(),
      });
      assert.equal(issued.status, 201, JSON.stringify(issued.body));
      tickets.push(issued.body.data.ticket);
    }
    return { sessionId, tickets };
  }

  async function readTicket(ticketId) {
    return (await pool.query(`SELECT * FROM "${schema}".tickets
      WHERE ticket_id = $1`, [ticketId])).rows[0];
  }

  async function history(ticketId, expectedActions) {
    const rows = (await pool.query(`SELECT * FROM "${schema}".ticket_events
      WHERE ticket_id = $1 ORDER BY occurred_at, event_id`, [ticketId])).rows;
    assert.deepEqual(rows.map((row) => row.action), expectedActions);
    let previousStatus = null;
    for (const row of rows) {
      assert.equal(row.from_status, previousStatus, 'History must form one state chain.');
      assert.equal(row.actor_user_id,
        ['ISSUED', 'CANCELLED'].includes(row.action) ? REPRESENTATIVE_ID : STAFF_ID);
      previousStatus = row.to_status;
    }
    const ticket = await readTicket(ticketId);
    assert.equal(ticket.status, previousStatus, 'The final event must match the stored ticket.');
    return ticket;
  }

  async function occupied(sessionId, expectedCount) {
    const rows = (await pool.query(`SELECT ticket_id FROM "${schema}".tickets
      WHERE session_id = $1 AND status IN ('CALLED', 'REGISTERING')`, [sessionId])).rows;
    assert.ok(rows.length <= 1, 'At most one ticket may occupy the counter.');
    assert.equal(rows.length, expectedCount);
  }

  async function snapshot(sessionId) {
    const tickets = (await pool.query(`SELECT * FROM "${schema}".tickets
      WHERE session_id = $1 ORDER BY number`, [sessionId])).rows;
    const events = (await pool.query(`SELECT e.* FROM "${schema}".ticket_events e
      JOIN "${schema}".tickets t ON t.ticket_id = e.ticket_id
      WHERE t.session_id = $1 ORDER BY e.occurred_at, e.event_id`, [sessionId])).rows;
    return { tickets, events };
  }

  async function makeCalledTicketDue(ticketId) {
    // Dữ liệu thời gian thử, không phải bằng chứng đã chờ thật 60 giây.
    // Trạng thái CALLED và sự kiện vẫn được tạo qua API thật.
    const result = await pool.query(`UPDATE "${schema}".tickets
      SET created_at = statement_timestamp() - interval '120 seconds',
          last_called_at = statement_timestamp() - interval '90 seconds',
          updated_at = statement_timestamp()
      WHERE ticket_id = $1 AND status = 'CALLED' RETURNING ticket_id`, [ticketId]);
    assert.equal(result.rowCount, 1);
  }

  async function waitForBlockedRequests(expected) {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const result = await pool.query(`SELECT count(*)::int AS total
        FROM pg_stat_activity
        WHERE application_name = $1 AND wait_event_type = 'Lock'
          AND query ILIKE '%queue_sessions%' AND query ILIKE '%FOR UPDATE%'`, [schema]);
      if (result.rows[0].total >= expected) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`Expected ${expected} requests waiting for the session lock.`);
  }

  async function race(sessionId, operations) {
    assert.equal(operations.length, 2);
    const gate = await pool.connect();
    const pending = [];
    let locked = false;
    try {
      await gate.query('BEGIN');
      locked = true;
      await gate.query(`SELECT session_id FROM "${schema}".queue_sessions
        WHERE session_id = $1 FOR UPDATE`, [sessionId]);
      for (const operation of operations) {
        const promise = Promise.resolve().then(operation);
        // Giữ lỗi để Promise.all xử lý, tránh rejection trong khi chờ quan sát khóa.
        promise.catch(() => {});
        pending.push(promise);
        await waitForBlockedRequests(pending.length);
      }
      await gate.query('COMMIT');
      locked = false;
      return await Promise.all(pending);
    } finally {
      try {
        if (locked) await gate.query('ROLLBACK');
      } finally {
        gate.release();
        await Promise.allSettled(pending);
      }
    }
  }

  async function withAuditUnavailable(operation) {
    // Tạo lỗi ghi audit trên bảng riêng, luôn khôi phục tên trong finally.
    await pool.query(`ALTER TABLE "${schema}".ticket_events RENAME TO q310_events_offline`);
    try {
      return await operation();
    } finally {
      await pool.query(`ALTER TABLE "${schema}".q310_events_offline RENAME TO ticket_events`);
    }
  }

  return {
    staffOne, staffTwo, representative, request, fixture, readTicket,
    history, occupied, snapshot, makeCalledTicketDue, race, withAuditUnavailable,
  };
}
