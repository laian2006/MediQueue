import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// WBS 3.8 (Đức Anh): tickets survive an API restart without a DB reset; a failed or interrupted
// issue transaction leaves nothing half-written and no number or requestId is reused or burned.
// The API is the REAL entry point (src/app/server.js, what `npm start` runs) in a child process,
// stopped with SIGTERM (graceful) or SIGKILL (crash), then started again on the same database.
const migrationsDir = fileURLToPath(new URL('../../../database/migrations/', import.meta.url));
const seedsDir = fileURLToPath(new URL('../../../database/seeds/', import.meta.url));
const serverEntry = fileURLToPath(new URL('../../src/app/server.js', import.meta.url));
const ORIGIN = 'http://localhost:5173';
const P1 = '10000000-0000-4000-8000-000000000001'; // rep_a + rep_b (seed)
const P2 = '10000000-0000-4000-8000-000000000002'; // rep_a (seed)
const ACTIVE = "('WAITING','CALLED','REGISTERING')";

async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Runs without a database: a connection that dies while checked out must not crash the process.
test('WBS 3.8: withTransaction survives a connection error emitted while the client is checked out', async () => {
  const { EventEmitter } = await import('node:events');
  const { withTransaction } = await import('../../src/shared/db/transaction.js');
  const client = new EventEmitter();
  const released = [];
  client.query = async (sql) => {
    if (sql === 'ROLLBACK') throw new Error('Connection terminated');
  };
  client.release = (error) => released.push(error);
  const pool = { connect: async () => client };
  const dropped = new Error('Connection terminated unexpectedly');
  await assert.rejects(withTransaction(pool, async () => {
    client.emit('error', dropped); // would throw "Unhandled 'error' event" without a listener
    throw dropped;
  }), dropped);
  assert.equal(released.length, 1);
  assert.ok(released[0] instanceof Error, 'the dead client is released with an error, so the pool discards it');
  assert.equal(client.listenerCount('error'), 0, 'no listener is left behind on a client back in the pool');

  // Connection lost after a successful ROLLBACK-less path: the error alone still discards the client.
  const second = new EventEmitter();
  second.query = async () => {};
  const secondReleased = [];
  second.release = (error) => secondReleased.push(error);
  await withTransaction({ connect: async () => second }, async () => { second.emit('error', dropped); });
  assert.deepEqual(secondReleased, [dropped]);
});

test('WBS 3.8: ticket persistence across API restart and rollback of interrupted issue transactions', {
  skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
  const { default: pg } = await import('pg');
  const { migrate, seed } = await import('../../src/shared/db/migrations.js');
  const tag = randomUUID().replaceAll('-', '');
  const schema = `mq_ticket_persist_${tag}`;
  const appName = `mq_persist_${tag}`.slice(0, 60);
  assert.match(schema, /^mq_ticket_persist_[a-f0-9]{32}$/);
  // The child API reaches the test schema through the connection string only (no code change).
  const dbUrl = new URL(process.env.TEST_DATABASE_URL);
  dbUrl.searchParams.set('options', `-c search_path=${schema}`);
  dbUrl.searchParams.set('application_name', appName);
  const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 3 });
  let pool;
  let api; // { child, base }
  let schemaCreated = false;

  async function startApi() {
    const port = await freePort();
    const child = spawn(process.execPath, [serverEntry], {
      // No --env-file: a developer's server/.env must not leak into the test.
      env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, NODE_ENV: 'test', PORT: String(port),
        DATABASE_URL: dbUrl.href, CLIENT_ORIGIN: ORIGIN, COOKIE_SECURE: 'false',
        SESSION_SECRET: 'test-only-secret-'.repeat(4), NO_SHOW_TIMEOUT_SECONDS: '60' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.on('exit', (code, signal) => { if (process.env.MQ_DEBUG) console.error(`[api exit ${code} ${signal}]\n${output}`); });
    const deadline = Date.now() + 15_000;
    while (!output.includes('listening')) {
      if (child.exitCode !== null) throw new Error(`API exited during startup:\n${output}`);
      if (Date.now() > deadline) throw new Error(`API did not start:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    api = { child, base: `http://127.0.0.1:${port}/api/v1` };
    return api;
  }
  async function stopApi(signal) {
    const { child } = api;
    api = undefined;
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill(signal);
    await exited;
  }

  t.after(async () => {
    try {
      if (api) await stopApi('SIGKILL');
      if (pool) await pool.end();
      if (schemaCreated) await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally {
      await admin.end();
    }
  });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  schemaCreated = true;
  pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 4,
    application_name: `${appName}_t`.slice(0, 63), options: `-c search_path=${schema}` });
  await migrate(pool, migrationsDir);
  await seed(pool, seedsDir);
  const repA = (await pool.query(`SELECT user_id FROM users WHERE username = 'rep_a'`)).rows[0].user_id;
  const extra = [];
  for (let i = 1; i <= 6; i += 1) { // TEST DATA ONLY: synthetic profiles in the test schema
    const { patient_id: id } = (await pool.query(`INSERT INTO patient_profiles (code, display_name)
      VALUES ($1, $2) RETURNING patient_id`, [`R${String(i).padStart(3, '0')}`, `Hồ sơ thử R${i}`])).rows[0];
    await pool.query('INSERT INTO patient_access (user_id, patient_id) VALUES ($1, $2)', [repA, id]);
    extra.push(id);
  }

  const cookies = {};
  async function call(method, path, who, json) {
    const headers = { Origin: ORIGIN, Cookie: cookies[who] };
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(api.base + path, { method, headers,
      body: json === undefined ? undefined : JSON.stringify(json) });
    return { status: response.status, body: await response.json() };
  }
  async function login(who) {
    const response = await fetch(`${api.base}/auth/login`, { method: 'POST',
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: who, password: 'Demo@12345' }) });
    assert.equal(response.status, 200, `login ${who}`);
    cookies[who] = response.headers.get('set-cookie').split(';')[0];
  }
  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  // Everything stored for a session, in a form that can be compared before/after a restart.
  const dump = async (sessionId) => ({
    session: await one(`SELECT status, last_issued_number FROM queue_sessions WHERE session_id = $1`, [sessionId]),
    tickets: (await pool.query(`SELECT ticket_id, patient_id, issued_by_user_id, request_id, number, status,
        created_at, updated_at, last_called_at FROM tickets WHERE session_id = $1 ORDER BY number`, [sessionId])).rows,
    events: (await pool.query(`SELECT e.event_id, e.ticket_id, e.action, e.from_status, e.to_status, e.occurred_at
        FROM ticket_events e JOIN tickets t USING (ticket_id) WHERE t.session_id = $1
        ORDER BY e.occurred_at, e.event_id`, [sessionId])).rows,
  });
  const issueBody = (sessionId, patientId, requestId = randomUUID()) => ({ patientId, sessionId, requestId });
  // Waits until the API's own backend is blocked on a lock (application_name comes from the URL).
  async function waitBlocked() {
    const deadline = Date.now() + 10_000;
    for (;;) {
      const row = (await admin.query(`SELECT pid FROM pg_stat_activity
        WHERE application_name = $1 AND wait_event_type = 'Lock'`, [appName])).rows[0];
      if (row) return row.pid;
      if (Date.now() > deadline) throw new Error('the API request never blocked on the lock');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
  // Holds ticket_events so an issue transaction stops AFTER the counter UPDATE and the ticket
  // INSERT, i.e. in the middle of its writes, before the ISSUED event and COMMIT.
  async function holdEvents() {
    const holder = await admin.connect();
    await holder.query('BEGIN');
    await holder.query(`LOCK TABLE "${schema}".ticket_events IN EXCLUSIVE MODE`);
    return {
      async release() {
        try { await holder.query('ROLLBACK'); } finally { holder.release(); }
      },
    };
  }

  await startApi();
  for (const who of ['staff_01', 'rep_a', 'rep_b']) await login(who);
  const opened = await call('POST', '/sessions', 'staff_01', {});
  assert.equal(opened.status, 201);
  const sessionId = opened.body.data.sessionId;

  // Shared across cases: tickets created before the restarts.
  const before = {};

  await t.test('P-01 graceful restart (SIGTERM, no DB reset) keeps tickets, statuses, events, counter and retry keys', async () => {
    const bodies = [issueBody(sessionId, P1), issueBody(sessionId, P2), issueBody(sessionId, extra[0]),
      issueBody(sessionId, extra[1])];
    const issued = [];
    for (const [i, body] of bodies.entries()) {
      const r = await call('POST', '/tickets', i === 0 ? 'rep_b' : 'rep_a', body);
      assert.equal(r.status, 201);
      issued.push(r.body.data.ticket);
    }
    assert.deepEqual(issued.map((x) => x.number), [1, 2, 3, 4]);
    // Mixed statuses: #1 CALLED by staff, #4 (the HIGHEST number) CANCELLED, #2 and #3 WAITING.
    assert.equal((await call('POST', '/queue/call-next', 'staff_01', { sessionId })).status, 200);
    assert.equal((await call('POST', `/tickets/${issued[3].ticketId}/cancel`, 'rep_a')).status, 200);
    const stored = await dump(sessionId);
    Object.assign(before, { bodies, issued, stored });

    await stopApi('SIGTERM');
    await startApi(); // same database, nothing reset; cookies from before the restart are reused

    assert.deepEqual(await dump(sessionId), stored, 'tickets, events and counter are unchanged by the restart');
    const p1 = await call('GET', `/tickets/${issued[0].ticketId}`, 'rep_b');
    assert.equal(p1.status, 200, 'the login session also survived (stored in PostgreSQL)');
    assert.equal(p1.body.data.ticket.status, 'CALLED');
    const replay = await call('POST', '/tickets', 'rep_a', bodies[1]);
    assert.equal(replay.status, 200, 'a retry after the restart replays, it does not issue again');
    assert.equal(replay.body.data.ticket.ticketId, issued[1].ticketId);
    const cancelledReplay = await call('POST', '/tickets', 'rep_a', bodies[3]);
    assert.equal(cancelledReplay.status, 200);
    assert.equal(cancelledReplay.body.data.ticket.status, 'CANCELLED', 'the stored ticket in its current state');
    // The cancelled #4 was the last number; it must NOT be handed out again.
    const next = await call('POST', '/tickets', 'rep_a', issueBody(sessionId, extra[1]));
    assert.equal(next.status, 201);
    assert.equal(next.body.data.ticket.number, 5);
    before.next = next.body.data.ticket;
  });

  await t.test('P-02 API crash (SIGKILL) in the middle of an issue transaction → rolled back; number and requestId still free', async () => {
    const start = await dump(sessionId);
    const body = issueBody(sessionId, extra[2]);
    const hold = await holdEvents();
    let pending;
    try {
      pending = call('POST', '/tickets', 'rep_a', body).catch((error) => ({ crashed: error }));
      await waitBlocked();
      // Counter UPDATE and ticket INSERT are done inside the open transaction (invisible to us).
      await stopApi('SIGKILL');
    } finally {
      await hold.release();
    }
    const outcome = await pending;
    assert.ok(outcome.crashed, 'the client got no response: the process died mid-request');
    // PostgreSQL aborts the transaction of a vanished client; wait until its backend is gone.
    const deadline = Date.now() + 10_000;
    while ((await admin.query(`SELECT count(*)::int AS n FROM pg_stat_activity WHERE application_name = $1`,
      [appName])).rows[0].n > 0) {
      if (Date.now() > deadline) throw new Error('the crashed backend did not go away');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.deepEqual(await dump(sessionId), start, 'no ticket, no event, no counter step left behind');

    await startApi();
    const retry = await call('POST', '/tickets', 'rep_a', body);
    assert.equal(retry.status, 201, 'the requestId of the crashed attempt was not burned');
    assert.equal(retry.body.data.ticket.number, 6, 'the number after #5; nothing committed was skipped or reused');
    const events = await one(`SELECT count(*)::int AS n FROM ticket_events WHERE ticket_id = $1 AND action = 'ISSUED'`,
      [retry.body.data.ticket.ticketId]);
    assert.equal(events.n, 1);
  });

  await t.test('P-03 DB connection killed mid-transaction while the API stays up → 500, rollback, pool keeps working', async () => {
    const start = await dump(sessionId);
    const body = issueBody(sessionId, extra[3]);
    const hold = await holdEvents();
    let failed;
    try {
      const pending = call('POST', '/tickets', 'rep_a', body);
      const pid = await waitBlocked();
      await admin.query('SELECT pg_terminate_backend($1)', [pid]);
      failed = await pending;
    } finally {
      await hold.release();
    }
    assert.equal(failed.status, 500);
    assert.equal(failed.body.error.code, 'INTERNAL_ERROR');
    assert.deepEqual(await dump(sessionId), start, 'the killed transaction left nothing behind');
    // The broken connection must not be handed out again: several requests in a row succeed.
    const again = await call('POST', '/tickets', 'rep_a', body);
    assert.equal(again.status, 201);
    assert.equal(again.body.data.ticket.number, 7);
    const more = await call('POST', '/tickets', 'rep_a', issueBody(sessionId, extra[4]));
    assert.equal(more.status, 201);
    assert.equal(more.body.data.ticket.number, 8);
    for (let i = 0; i < 4; i += 1) {
      const active = await call('GET', `/tickets/active?patientId=${extra[4]}&sessionId=${sessionId}`, 'rep_a');
      assert.equal(active.status, 200);
    }
  });

  await t.test('P-04 failure injected at every step of the issue transaction → each one rolls back completely', async () => {
    const { createTicketIssueService } = await import('../../src/modules/tickets/ticket-issue.service.js');
    const { createTicketRepository } = await import('../../src/modules/tickets/ticket.repository.js');
    const { withTransaction } = await import('../../src/shared/db/transaction.js');
    const { appendTicketEvent } = await import('../../src/modules/audit/append-ticket-event.js');
    const actor = { userId: repA, role: 'REPRESENTATIVE' };
    const patientAccess = { assertCanAccessPatient: async () => {} }; // access is not under test here
    const STEPS = ['lockSession', 'findActiveForPatient', 'allocateNumber', 'insertWaiting', 'appendTicketEvent'];
    const body = issueBody(sessionId, extra[5]);
    for (const step of STEPS) {
      const start = await dump(sessionId);
      // Fails AFTER the step's own SQL has run on the transaction client.
      const failing = (db) => {
        const repository = createTicketRepository(db);
        if (!(step in repository) || db === pool) return repository;
        return { ...repository, async [step](...args) {
          await repository[step](...args);
          throw new Error(`injected failure after ${step}`);
        } };
      };
      const failingEvent = async (client, event) => {
        await appendTicketEvent(client, event);
        if (step === 'appendTicketEvent') throw new Error('injected failure after appendTicketEvent');
      };
      const service = createTicketIssueService({ db: pool, withTransaction, createRepository: failing,
        patientAccess, appendTicketEvent: failingEvent });
      await assert.rejects(service.issueWithStatus(actor, body), new RegExp(`injected failure after ${step}`));
      assert.deepEqual(await dump(sessionId), start, `${step}: nothing written`);
      const idle = await one(`SELECT count(*)::int AS n FROM pg_stat_activity
        WHERE application_name = $1 AND state LIKE 'idle in transaction%'`, [`${appName}_t`.slice(0, 63)]);
      assert.equal(idle.n, 0, `${step}: no aborted transaction left open on a pooled connection`);
    }
    // After five failed attempts with the same requestId the real API issues it once, as number 9.
    const ok = await call('POST', '/tickets', 'rep_a', body);
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.ticket.number, 9);
  });

  await t.test('P-05 second graceful restart after the failures → final data consistent and complete', async () => {
    await stopApi('SIGTERM');
    // Startup path of a redeploy: migrations re-run on the existing database must change nothing.
    const stored = await dump(sessionId);
    await migrate(pool, migrationsDir);
    await startApi();
    assert.deepEqual(await dump(sessionId), stored);
    const totals = await one(`SELECT count(*)::int AS tickets, count(DISTINCT number)::int AS numbers,
        min(number) AS min, max(number) AS max,
        (SELECT last_issued_number FROM queue_sessions WHERE session_id = $1) AS counter,
        (SELECT count(*)::int FROM ticket_events e JOIN tickets t2 USING (ticket_id)
          WHERE t2.session_id = $1 AND e.action = 'ISSUED') AS issued_events,
        count(*) FILTER (WHERE status IN ${ACTIVE})::int AS active
      FROM tickets WHERE session_id = $1`, [sessionId]);
    assert.deepEqual(totals, { tickets: 9, numbers: 9, min: 1, max: 9, counter: 9, issued_events: 9, active: 8 },
      '9 tickets numbered 1..9 with no gap or reuse, one ISSUED each; only #4 is cancelled');
    for (const ticket of before.issued) {
      const r = await call('GET', `/tickets/${ticket.ticketId}`, ticket.number === 1 ? 'rep_b' : 'rep_a');
      assert.equal(r.status, 200, `ticket #${ticket.number} is still readable through the API`);
      assert.equal(r.body.data.ticket.number, ticket.number);
    }
    await stopApi('SIGTERM');
  });
});
