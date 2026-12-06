import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// WBS 2.8 + 3.7 (Đức Anh): concurrent issuance, stop and retries, on the shared app with real login.
// Every scenario uses a barrier: the test holds the queue_sessions row lock, fires all
// requests, waits until PostgreSQL reports each of them blocked on that lock, then releases
// it. This guarantees real contention; firing requests one after another is not a race test.
// Scope: these cases check responses and FINAL DATA (tickets, ISSUED events, counter, times).
// They do not isolate the locking design on their own: the DB guards (allocateNumber's
// `status = 'OPEN'`, uq_tickets_active_patient) would also block some failures. The lock
// order itself was confirmed by source review (PR #26).
const migrationsDir = fileURLToPath(new URL('../../../database/migrations/', import.meta.url));
const seedsDir = fileURLToPath(new URL('../../../database/seeds/', import.meta.url));
const P1 = '10000000-0000-4000-8000-000000000001'; // shared by rep_a and rep_b (seed)
const EXTRA = 20; // extra patients granted to rep_a for the 20-request scenario

test('WBS 2.8/3.7: concurrent ticket issuance, stop and retries on PostgreSQL', {
  skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
  const { default: pg } = await import('pg');
  const { createApp } = await import('../../src/app/app.js');
  const { migrate, seed } = await import('../../src/shared/db/migrations.js');
  const tag = randomUUID().replaceAll('-', '');
  const schema = `mq_ticket_conc_${tag}`;
  const appName = `mq_conc_${tag}`.slice(0, 60); // identifies OUR backends in pg_stat_activity
  assert.match(schema, /^mq_ticket_conc_[a-f0-9]{32}$/);
  const config = { clientOrigin: 'http://localhost:5173', sessionSecret: 'test-only-secret-'.repeat(4),
    cookieSecure: false, noShowTimeoutSeconds: 60, sessionSchema: schema };
  const admin = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  let pool;
  let running;
  let schemaCreated = false;
  t.after(async () => {
    try {
      if (running?.server.listening) await new Promise((resolve) => running.server.close(resolve));
      if (running) await running.app.locals.sessionStore.close();
      if (pool) await pool.end();
      if (schemaCreated) await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally {
      await admin.end();
    }
  });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  schemaCreated = true;
  // max 24: 20 concurrent requests must all be able to hold a connection while blocked.
  pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, max: 24,
    application_name: appName, options: `-c search_path=${schema},public` });
  await migrate(pool, migrationsDir);
  await seed(pool, seedsDir);

  const app = createApp({ pool, config });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  running = { app, server };
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  const cookies = {};
  async function call(method, path, who, json) {
    const headers = { Origin: config.clientOrigin, Cookie: cookies[who] };
    if (json !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
    return { status: response.status, body: await response.json() };
  }
  for (const who of ['staff_01', 'rep_a', 'rep_b']) {
    const response = await fetch(`${base}/auth/login`, { method: 'POST',
      headers: { Origin: config.clientOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: who, password: 'Demo@12345' }) });
    assert.equal(response.status, 200, `login ${who}`);
    cookies[who] = response.headers.get('set-cookie').split(';')[0];
  }
  const repA = (await pool.query(`SELECT user_id FROM users WHERE username = 'rep_a'`)).rows[0].user_id;
  // TEST DATA ONLY: 20 extra synthetic patients for rep_a (no real data).
  const extra = [];
  for (let i = 1; i <= EXTRA; i += 1) {
    const { patient_id: id } = (await pool.query(`INSERT INTO patient_profiles (code, display_name)
      VALUES ($1, $2) RETURNING patient_id`, [`C${String(i).padStart(3, '0')}`, `Hồ sơ thử ${i}`])).rows[0];
    await pool.query('INSERT INTO patient_access (user_id, patient_id) VALUES ($1, $2)', [repA, id]);
    extra.push(id);
  }

  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];
  const snapshot = (sessionId) => one(`SELECT
      (SELECT count(*)::int FROM tickets WHERE session_id = $1) AS tickets,
      (SELECT count(*)::int FROM ticket_events e JOIN tickets t USING (ticket_id)
        WHERE t.session_id = $1 AND e.action = 'ISSUED') AS issued_events,
      (SELECT last_issued_number FROM queue_sessions WHERE session_id = $1) AS counter`, [sessionId]);
  const openSession = async () => {
    const res = await call('POST', '/sessions', 'staff_01', {});
    assert.equal(res.status, 201);
    return res.body.data.sessionId;
  };
  const closeSession = async (sessionId) => {
    await pool.query(`UPDATE tickets SET status = 'CANCELLED', updated_at = statement_timestamp()
      WHERE session_id = $1 AND status IN ('WAITING','CALLED','REGISTERING')`, [sessionId]); // test data only
    if ((await call('POST', `/sessions/${sessionId}/stop`, 'staff_01')).status !== 200) throw new Error('stop failed');
    assert.equal((await call('POST', `/sessions/${sessionId}/close`, 'staff_01')).status, 200);
  };

  // Barrier: hold the session row lock, start the requests group by group, and after each group
  // wait until PostgreSQL reports that many of OUR backends blocked on a lock; then release so
  // they compete at the same instant. Group order only fixes the order in which requests START
  // waiting; PostgreSQL does not guarantee that the lock is granted in that order.
  // `blocked` lets a group declare how many of its requests are EXPECTED to wait (retries don't).
  async function race(sessionId, groups) {
    const holder = await admin.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT 1 FROM "${schema}".queue_sessions WHERE session_id = $1 FOR UPDATE`, [sessionId]);
      const pending = [];
      let expected = 0;
      for (const group of groups) {
        const starters = Array.isArray(group) ? group : group.starters;
        expected += Array.isArray(group) ? starters.length : group.blocked;
        pending.push(...starters.map((start) => start()));
        const deadline = Date.now() + 10_000;
        for (;;) {
          const { n } = (await admin.query(`SELECT count(*)::int AS n FROM pg_stat_activity
            WHERE application_name = $1 AND wait_event_type = 'Lock'`, [appName])).rows[0];
          if (n >= expected) break;
          if (Date.now() > deadline) throw new Error(`only ${n}/${expected} requests reached the lock`);
          await new Promise((resolve) => setTimeout(resolve, 20));
        }
      }
      await holder.query('COMMIT');
      return await Promise.all(pending);
    } catch (error) {
      await holder.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      holder.release();
    }
  }
  const issueBody = (sessionId, patientId, requestId = randomUUID()) => ({ patientId, sessionId, requestId });
  const issue = (who, body) => () => call('POST', '/tickets', who, body);

  await t.test('C-01 twenty patients at the same instant → 20 tickets numbered 1..20, 20 ISSUED events, counter 20', async () => {
    const sessionId = await openSession();
    const results = await race(sessionId, [extra.map((patientId) => issue('rep_a', issueBody(sessionId, patientId)))]);
    assert.deepEqual(results.map((r) => r.status), Array(EXTRA).fill(201));
    const numbers = results.map((r) => r.body.data.ticket.number).sort((a, b) => a - b);
    assert.deepEqual(numbers, Array.from({ length: EXTRA }, (_, i) => i + 1), 'unique, no gap, none lost');
    assert.deepEqual(await snapshot(sessionId), { tickets: EXTRA, issued_events: EXTRA, counter: EXTRA });
    const perTicket = await pool.query(`SELECT t.number, count(e.event_id)::int AS events FROM tickets t
      LEFT JOIN ticket_events e ON e.ticket_id = t.ticket_id AND e.action = 'ISSUED'
      WHERE t.session_id = $1 GROUP BY t.number`, [sessionId]);
    assert.ok(perTicket.rows.every((r) => r.events === 1), 'every ticket has exactly one ISSUED event');
    const waiting = results.map((r) => r.body.data).sort((a, b) => a.ticket.number - b.ticket.number);
    assert.deepEqual(waiting.map((v) => v.waitingAhead), Array.from({ length: EXTRA }, (_, i) => i));
    // The session row must not move back in time when blocked transactions commit late.
    const clock = await one(`SELECT s.updated_at >= max(t.created_at) AS monotonic FROM queue_sessions s
      JOIN tickets t ON t.session_id = s.session_id WHERE s.session_id = $1 GROUP BY s.updated_at`, [sessionId]);
    assert.equal(clock.monotonic, true, 'queue_sessions.updated_at went backwards');
    await closeSession(sessionId);
  });

  await t.test('C-02 two representatives, same patient, same instant (5 rounds) → always one active ticket, the other 409', async () => {
    const sessionId = await openSession();
    for (let round = 1; round <= 5; round += 1) {
      const results = await race(sessionId, [[issue('rep_a', issueBody(sessionId, P1)), issue('rep_b', issueBody(sessionId, P1))]]);
      const statuses = results.map((r) => r.status).sort();
      assert.deepEqual(statuses, [201, 409], `round ${round}`);
      const winner = results.find((r) => r.status === 201).body.data.ticket;
      const loser = results.find((r) => r.status === 409).body.error;
      assert.equal(loser.code, 'ACTIVE_TICKET_EXISTS');
      assert.deepEqual(loser.details, { ticketId: winner.ticketId });
      const active = await one(`SELECT count(*)::int AS n FROM tickets WHERE session_id = $1 AND patient_id = $2
        AND status IN ('WAITING','CALLED','REGISTERING')`, [sessionId, P1]);
      assert.equal(active.n, 1);
      await pool.query(`UPDATE tickets SET status = 'CANCELLED', updated_at = statement_timestamp() WHERE ticket_id = $1`,
        [winner.ticketId]); // test data: free the patient for the next round
    }
    assert.deepEqual(await snapshot(sessionId), { tickets: 5, issued_events: 5, counter: 5 });
    await closeSession(sessionId);
  });

  async function stopRace(stopQueuesFirst) {
    const sessionId = await openSession();
    const issues = extra.slice(0, 10).map((patientId) => issue('rep_a', issueBody(sessionId, patientId)));
    const stop = () => call('POST', `/sessions/${sessionId}/stop`, 'staff_01');
    const groups = stopQueuesFirst ? [[stop], issues] : [issues, [stop]];
    const results = await race(sessionId, groups);
    const stopResult = stopQueuesFirst ? results.shift() : results.pop();
    assert.equal(stopResult.status, 200);
    assert.equal(stopResult.body.data.status, 'STOPPED');
    for (const r of results) {
      assert.ok(r.status === 201 || (r.status === 409 && r.body.error.code === 'INVALID_STATE'), JSON.stringify(r));
    }
    const created = results.filter((r) => r.status === 201).length;
    assert.deepEqual(await snapshot(sessionId), { tickets: created, issued_events: created, counter: created },
      'tickets, ISSUED events and the counter agree; rejected requests left nothing behind');
    const order = await one(`SELECT max(e.occurred_at) < s.stopped_at OR max(e.occurred_at) IS NULL AS before_stop
      FROM queue_sessions s LEFT JOIN tickets t ON t.session_id = s.session_id
      LEFT JOIN ticket_events e ON e.ticket_id = t.ticket_id AND e.action = 'ISSUED'
      WHERE s.session_id = $1 GROUP BY s.stopped_at`, [sessionId]);
    assert.equal(order.before_stop, true, 'a ticket was issued after the stop was recorded');
    const late = await call('POST', '/tickets', 'rep_a', issueBody(sessionId, extra[15]));
    assert.equal(late.status, 409);
    assert.equal(late.body.error.code, 'INVALID_STATE');
    await closeSession(sessionId);
    return created;
  }

  // C-03a/b vary the order in which requests START waiting. How many issues complete before the
  // stop depends on lock scheduling and is NOT asserted; the invariants in stopRace() are.
  await t.test('C-03a stop starts waiting before ten issues → any split; no issue after stop, data and events consistent', async () => {
    const created = await stopRace(true);
    t.diagnostic(`C-03a: ${created}/10 issued before the stop (not asserted)`);
  });

  await t.test('C-03b ten issues start waiting before stop → any split; no issue after stop, data and events consistent', async () => {
    const created = await stopRace(false);
    t.diagnostic(`C-03b: ${created}/10 issued before the stop (not asserted)`);
  });

  await t.test('C-04 after STOPPED is committed, ten simultaneous requests issue nothing', async () => {
    const sessionId = await openSession();
    assert.equal((await call('POST', `/sessions/${sessionId}/stop`, 'staff_01')).status, 200);
    const results = await race(sessionId, [extra.slice(0, 10).map((patientId) => issue('rep_a', issueBody(sessionId, patientId)))]);
    assert.ok(results.every((r) => r.status === 409 && r.body.error.code === 'INVALID_STATE'));
    assert.deepEqual(await snapshot(sessionId), { tickets: 0, issued_events: 0, counter: 0 });
    assert.equal((await call('POST', `/sessions/${sessionId}/close`, 'staff_01')).status, 200);
  });

  await t.test('C-05 retries and stop together: same-key retries all get the stored ticket, a new key is refused after stop', async () => {
    const sessionId = await openSession();
    const body = issueBody(sessionId, extra[0]);
    const first = await call('POST', '/tickets', 'rep_a', body);
    assert.equal(first.status, 201);
    const results = await race(sessionId, [
      [() => call('POST', `/sessions/${sessionId}/stop`, 'staff_01')],
      { starters: [issue('rep_a', body), issue('rep_a', body), issue('rep_a', body)], blocked: 0 },
    ]);
    // Retries are answered before the OPEN check (2.7), so they never block on the session lock.
    const retries = results.slice(1);
    for (const r of retries) {
      assert.equal(r.status, 200);
      assert.equal(r.body.data.ticket.ticketId, first.body.data.ticket.ticketId);
    }
    assert.equal(results[0].status, 200); // stop
    const fresh = await call('POST', '/tickets', 'rep_a', issueBody(sessionId, extra[1]));
    assert.equal(fresh.status, 409);
    assert.equal(fresh.body.error.code, 'INVALID_STATE');
    assert.deepEqual(await snapshot(sessionId), { tickets: 1, issued_events: 1, counter: 1 });
    await closeSession(sessionId);
  });

  await t.test('C-06 failed issue transaction leaves no ticket, counter or requestId behind; the same key succeeds later', async () => {
    const sessionId = await openSession();
    const body = issueBody(sessionId, extra[2]);
    await pool.query('ALTER TABLE ticket_events RENAME TO ticket_events_hidden_for_test');
    let failed;
    try {
      failed = await call('POST', '/tickets', 'rep_a', body);
    } finally {
      await pool.query('ALTER TABLE ticket_events_hidden_for_test RENAME TO ticket_events');
    }
    assert.equal(failed.status, 500);
    assert.equal(failed.body.error.code, 'INTERNAL_ERROR');
    assert.deepEqual(await snapshot(sessionId), { tickets: 0, issued_events: 0, counter: 0 });
    const again = await call('POST', '/tickets', 'rep_a', body);
    assert.equal(again.status, 201, 'the requestId was not burned by the rolled-back attempt');
    assert.equal(again.body.data.ticket.number, 1, 'the rolled-back attempt did not consume a number');
    await closeSession(sessionId);
  });

  // ---------------------------------------------------------------------------------------------
  // WBS 3.7 (Đức Anh): 20 requests, two representatives, same-key and conflicting-key retries.
  // Same barrier as above. Every response is classified; a valid business conflict (409 with a
  // known code, or a 200 replay) is NOT a server error. Only 5xx/unknown responses are bugs.
  // Set MQ_EVIDENCE_DIR to write config, responses and final-data queries as JSON evidence.
  // ---------------------------------------------------------------------------------------------
  const ROUNDS = Number(process.env.MQ_CONC_ROUNDS ?? 3);
  const repB = (await pool.query(`SELECT user_id FROM users WHERE username = 'rep_b'`)).rows[0].user_id;
  const addPatients = async (prefix, count, owners) => {
    const ids = [];
    for (let i = 1; i <= count; i += 1) { // TEST DATA ONLY: synthetic profiles, test schema only
      const { patient_id: id } = (await pool.query(`INSERT INTO patient_profiles (code, display_name)
        VALUES ($1, $2) RETURNING patient_id`, [`${prefix}${String(i).padStart(3, '0')}`, `Hồ sơ thử ${prefix}${i}`])).rows[0];
      for (const owner of owners) await pool.query('INSERT INTO patient_access (user_id, patient_id) VALUES ($1, $2)', [owner, id]);
      ids.push(id);
    }
    return ids;
  };
  const onlyB = await addPatients('D', 10, [repB]); // rep_b only
  const shared = await addPatients('S', 5, [repA, repB]); // shared by rep_a and rep_b
  const codeOf = new Map((await pool.query('SELECT patient_id, code FROM patient_profiles')).rows
    .map((r) => [r.patient_id, r.code]));

  const BUSINESS = new Set(['ACTIVE_TICKET_EXISTS', 'IDEMPOTENCY_CONFLICT', 'INVALID_STATE', 'COUNTER_BUSY', 'QUEUE_EMPTY']);
  // `action` = call-next / cancel: their 200 is a plain success, not an issue replay.
  const classify = (r, kind = 'issue') => {
    if (r.status === 201) return 'created';
    if (r.status === 200) return kind === 'action' ? 'ok' : 'replay';
    if (r.status === 409 && BUSINESS.has(r.body?.error?.code)) return `conflict:${r.body.error.code}`;
    if (r.status >= 500) return 'server-error';
    return 'unexpected';
  };
  const tally = (outcomes) => outcomes.reduce((acc, o) => ({ ...acc, [o]: (acc[o] ?? 0) + 1 }), {});

  // Final-data queries: each must return zero rows (or the expected totals) after every round.
  const FINAL_QUERIES = {
    duplicateNumbers: `SELECT number, count(*)::int AS n FROM tickets WHERE session_id = $1
      GROUP BY number HAVING count(*) > 1`,
    multipleActivePerPatient: `SELECT patient_id, count(*)::int AS n FROM tickets WHERE session_id = $1
      AND status IN ('WAITING','CALLED','REGISTERING') GROUP BY patient_id HAVING count(*) > 1`,
    duplicateRequestKeys: `SELECT issued_by_user_id, request_id, count(*)::int AS n FROM tickets
      WHERE session_id = $1 GROUP BY 1, 2 HAVING count(*) > 1`,
    moreThanOneAtCounter: `SELECT count(*)::int AS n FROM tickets WHERE session_id = $1
      AND status IN ('CALLED','REGISTERING') HAVING count(*) > 1`,
    ticketsWithoutOneIssuedEvent: `SELECT t.number, count(e.event_id)::int AS issued FROM tickets t
      LEFT JOIN ticket_events e ON e.ticket_id = t.ticket_id AND e.action = 'ISSUED'
      WHERE t.session_id = $1 GROUP BY t.ticket_id, t.number HAVING count(e.event_id) <> 1`,
    totals: `SELECT count(*)::int AS tickets, COALESCE(min(number), 0) AS min_number,
      COALESCE(max(number), 0) AS max_number,
      (SELECT last_issued_number FROM queue_sessions WHERE session_id = $1) AS counter
      FROM tickets WHERE session_id = $1`,
  };
  async function finalData(sessionId, expectedTickets) {
    const rows = {};
    for (const [name, sql] of Object.entries(FINAL_QUERIES)) rows[name] = (await pool.query(sql, [sessionId])).rows;
    for (const name of ['duplicateNumbers', 'multipleActivePerPatient', 'duplicateRequestKeys', 'moreThanOneAtCounter',
      'ticketsWithoutOneIssuedEvent']) {
      assert.deepEqual(rows[name], [], name);
    }
    assert.deepEqual(rows.totals[0], { tickets: expectedTickets, min_number: expectedTickets ? 1 : 0,
      max_number: expectedTickets, counter: expectedTickets }, 'numbers 1..N with no gap, counter = N');
    return rows;
  }

  const evidence = { cases: [] };
  // Each request is described by a label so the evidence is readable without UUIDs.
  const req = (label, who, sessionId, patientId, requestId = randomUUID()) =>
    ({ label, who, patientId, requestId, body: issueBody(sessionId, patientId, requestId) });
  const fire = (r) => () => call('POST', '/tickets', r.who, r.body);
  function record(caseId, round, requests, results, final) {
    const responses = requests.map((r, i) => ({
      label: r.label, who: r.who, patient: codeOf.get(r.patientId) ?? null, outcome: classify(results[i], r.kind),
      status: results[i].status,
      number: results[i].body?.data?.ticket?.number ?? results[i].body?.data?.number ?? null,
      // Ticket the response refers to: issued/replayed, called (queue DTO), or the blocking one (409 details).
      ticketId: (results[i].body?.data?.ticket?.ticketId ?? results[i].body?.data?.ticketId
        ?? results[i].body?.error?.details?.ticketId)?.slice(0, 8) ?? null,
    }));
    evidence.cases.push({ case: caseId, round, summary: tally(responses.map((r) => r.outcome)), responses, final });
    assert.ok(responses.every((r) => r.outcome !== 'server-error' && r.outcome !== 'unexpected'),
      `${caseId} round ${round}: no 5xx/unknown response\n${JSON.stringify(responses, null, 1)}`);
    return responses;
  }

  // Each round runs in its own session; cleanup runs even when an assertion fails, so one failing
  // case does not leave an OPEN session behind and break the cases after it.
  async function inSession(fn) {
    const sessionId = await openSession();
    try {
      await fn(sessionId);
    } catch (error) {
      await closeSession(sessionId).catch(() => {}); // keep the original failure visible
      throw error;
    }
    await closeSession(sessionId);
  }

  await t.test('3.7-A 20 requests, two representatives, 20 different patients (repeated) → numbers 1..20, no error', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        const requests = [
          ...extra.slice(0, 10).map((p, i) => req(`A${i + 1}`, 'rep_a', sessionId, p)),
          ...onlyB.map((p, i) => req(`B${i + 1}`, 'rep_b', sessionId, p)),
        ];
        const results = await race(sessionId, [requests.map(fire)]);
        const final = await finalData(sessionId, 20);
        const responses = record('3.7-A', round, requests, results, final);
        assert.ok(responses.every((r) => r.outcome === 'created'));
        assert.deepEqual(responses.map((r) => r.number).sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
      });
    }
  });

  await t.test('3.7-B two representatives on 5 shared patients at once (repeated; also with the SAME requestId) → one ticket per patient', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        // From round 2, rep_b reuses rep_a's requestId: the key is per user, so this is NOT an
        // idempotency conflict but an ACTIVE_TICKET_EXISTS for whichever request loses.
        const requests = shared.flatMap((p, i) => {
          const a = req(`S${i + 1}/rep_a`, 'rep_a', sessionId, p);
          return [a, req(`S${i + 1}/rep_b`, 'rep_b', sessionId, p, round > 1 ? a.requestId : randomUUID())];
        });
        const results = await race(sessionId, [requests.map(fire)]);
        const final = await finalData(sessionId, 5);
        const responses = record('3.7-B', round, requests, results, final);
        for (let i = 0; i < shared.length; i += 1) {
          const pair = [results[2 * i], results[2 * i + 1]];
          assert.deepEqual(pair.map(classify).sort(), ['conflict:ACTIVE_TICKET_EXISTS', 'created'], `S${i + 1} round ${round}`);
          const winner = pair.find((r) => r.status === 201).body.data.ticket;
          assert.deepEqual(pair.find((r) => r.status === 409).body.error.details, { ticketId: winner.ticketId });
        }
        assert.equal(responses.filter((r) => r.outcome === 'created').length, 5);
      });
    }
  });

  await t.test('3.7-C same requestId sent 5 times at once (lost response) → one 201, four 200 with the same ticket', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        const original = req('R', 'rep_a', sessionId, extra[0]);
        const requests = Array.from({ length: 5 }, (_, i) => ({ ...original, label: `R#${i + 1}` }));
        // No ticket exists yet, so every copy passes the pre-check and waits on the session lock;
        // the winner commits and the others must find it on the in-transaction lookup (2.7).
        const results = await race(sessionId, [requests.map(fire)]);
        const final = await finalData(sessionId, 1);
        const responses = record('3.7-C', round, requests, results, final);
        assert.deepEqual(tally(responses.map((r) => r.outcome)), { created: 1, replay: 4 });
        const ids = new Set(results.map((r) => r.body.data.ticket.ticketId));
        assert.equal(ids.size, 1, 'every copy returns the same ticket');
        assert.ok(results.every((r) => r.body.data.ticket.number === 1));
      });
    }
  });

  await t.test('3.7-D same requestId with different patients at once → one wins; the conflicting body is 409 IDEMPOTENCY_CONFLICT', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        const key = randomUUID();
        const requests = [
          req('K/C002#1', 'rep_a', sessionId, extra[1], key),
          req('K/C002#2', 'rep_a', sessionId, extra[1], key),
          req('K/C003', 'rep_a', sessionId, extra[2], key),
        ];
        const results = await race(sessionId, [requests.map(fire)]);
        const final = await finalData(sessionId, 1);
        const responses = record('3.7-D', round, requests, results, final);
        const outcomes = responses.map((r) => r.outcome);
        const c002Won = outcomes.slice(0, 2).includes('created');
        // Either body may win the lock; both legal outcomes are listed and nothing else is accepted.
        const legal = c002Won
          ? [['created', 'replay', 'conflict:IDEMPOTENCY_CONFLICT'], ['replay', 'created', 'conflict:IDEMPOTENCY_CONFLICT']]
          : [['conflict:IDEMPOTENCY_CONFLICT', 'conflict:IDEMPOTENCY_CONFLICT', 'created']];
        assert.ok(legal.some((l) => JSON.stringify(l) === JSON.stringify(outcomes)), JSON.stringify(outcomes));
        const winnerPatient = c002Won ? extra[1] : extra[2];
        const stored = await one('SELECT patient_id FROM tickets WHERE session_id = $1', [sessionId]);
        assert.equal(stored.patient_id, winnerPatient, 'the losing body did not overwrite the stored request');
      });
    }
  });

  await t.test('3.7-E mixed 20 at once (11 single, 2 shared × 2 reps, 3 same-key, 2 conflicting-key), then every request retried', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        const dup = req('DUP', 'rep_b', sessionId, onlyB[5]);
        const key = randomUUID();
        const requests = [
          ...extra.slice(0, 6).map((p, i) => req(`A${i + 1}`, 'rep_a', sessionId, p)),
          ...onlyB.slice(0, 5).map((p, i) => req(`B${i + 1}`, 'rep_b', sessionId, p)),
          ...shared.slice(0, 2).flatMap((p, i) => [req(`S${i + 1}/rep_a`, 'rep_a', sessionId, p), req(`S${i + 1}/rep_b`, 'rep_b', sessionId, p)]),
          { ...dup, label: 'DUP#1' }, { ...dup, label: 'DUP#2' }, { ...dup, label: 'DUP#3' },
          req('KX/C007', 'rep_a', sessionId, extra[6], key), req('KX/C008', 'rep_a', sessionId, extra[7], key),
        ];
        assert.equal(requests.length, 20);
        const results = await race(sessionId, [requests.map(fire)]);
        // 11 singles + 1 per shared patient (2) + 1 for DUP + 1 for the conflicting key = 15 tickets.
        const final = await finalData(sessionId, 15);
        const responses = record('3.7-E', round, requests, results, final);
        const summary = tally(responses.map((r) => r.outcome));
        assert.deepEqual(summary, { created: 15, replay: 2, 'conflict:ACTIVE_TICKET_EXISTS': 2, 'conflict:IDEMPOTENCY_CONFLICT': 1 });

        // Retry every request once, in order (the client lost every response). Nothing new is created:
        // a 201 becomes a 200 with the same ticket; a 409 stays the same 409.
        const retried = [];
        for (const r of requests) retried.push(await fire(r)());
        const afterRetry = await finalData(sessionId, 15);
        const retryResponses = record('3.7-E/retry', round, requests, retried, afterRetry);
        responses.forEach((first, i) => {
          const again = retryResponses[i];
          const expected = first.outcome === 'created' ? 'replay' : first.outcome;
          assert.equal(again.outcome, expected, `${first.label}: ${first.outcome} → ${again.outcome}`);
          if (first.ticketId) assert.equal(again.ticketId, first.ticketId, `${first.label} same ticket`);
        });
      });
    }
  });

  // Cross-module (left open in 2-8.md): issuing (tickets), call-next (queue, Hoàng Anh) and
  // cancel (2.13, Đạt) all take the session row lock first, so they serialise in SOME order.
  // Which order is not asserted; every legal order is listed and the final data must agree.
  await t.test('3.7-F issue + call-next ×2 + cancel + re-issue of the cancelled patient at once → one called, numbers intact', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await inSession(async (sessionId) => {
        const first = [req('S1', 'rep_a', sessionId, shared[0]), req('A1', 'rep_a', sessionId, extra[0]),
          req('A2', 'rep_a', sessionId, extra[1])];
        const seeded = [];
        for (const r of first) seeded.push((await fire(r)()).body.data.ticket); // numbers 1, 2, 3
        assert.deepEqual(seeded.map((x) => x.number), [1, 2, 3]);
        const s1Ticket = seeded[0].ticketId;
        const callNext = { label: 'CALL#1', who: 'staff_01', patientId: null, kind: 'action' };
        const requests = [
          callNext, { ...callNext, label: 'CALL#2' },
          { label: 'CANCEL S1 (rep_b)', who: 'rep_b', patientId: shared[0], kind: 'action' },
          req('REISSUE S1', 'rep_a', sessionId, shared[0]),
          ...extra.slice(2, 6).map((p, i) => req(`A${i + 3}`, 'rep_a', sessionId, p)),
          ...onlyB.slice(0, 4).map((p, i) => req(`B${i + 1}`, 'rep_b', sessionId, p)),
        ];
        const starters = [
          () => call('POST', '/queue/call-next', 'staff_01', { sessionId }),
          () => call('POST', '/queue/call-next', 'staff_01', { sessionId }),
          () => call('POST', `/tickets/${s1Ticket}/cancel`, 'rep_b'),
          ...requests.slice(3).map(fire),
        ];
        // Odd rounds: everything starts waiting together (call-next usually reaches the lock first,
        // its path is shorter). Even rounds: cancel, then re-issue, start waiting before the rest, so
        // the cancel-first order is also exercised. Results are put back in request order.
        const all = [...starters.keys()];
        const groups = round % 2 ? [all] : [[2], [3], all.filter((i) => i !== 2 && i !== 3)];
        const flat = await race(sessionId, groups.map((g) => g.map((i) => starters[i])));
        const results = [];
        groups.flat().forEach((i, k) => { results[i] = flat[k]; });
        const [call1, call2, cancel, reissue] = results;
        const reissued = reissue.status === 201 ? 1 : 0;
        const final = await finalData(sessionId, 3 + 8 + reissued);
        const responses = record('3.7-F', round, requests, results, final);
        const outcomes = responses.map((r) => r.outcome);

        assert.deepEqual(outcomes.slice(4), Array(8).fill('created'), 'new patients are never blocked by the queue');
        assert.deepEqual([classify(call1, 'action'), classify(call2, 'action')].sort(), ['conflict:COUNTER_BUSY', 'ok'],
          'exactly one call-next succeeds (200), the other finds the counter busy');
        const called = [call1, call2].find((r) => r.status === 200).body.data;
        const cancelled = cancel.status === 200;
        if (cancelled) {
          // Cancel came before call-next: #1 left the queue, so call-next took #2.
          assert.equal(called.number, 2);
          assert.equal(cancel.body.data.ticket.status, 'CANCELLED');
        } else {
          // Call-next came first: #1 is CALLED and can no longer be cancelled, nor re-issued.
          assert.equal(called.number, 1);
          assert.equal(classify(cancel, 'action'), 'conflict:INVALID_STATE');
          assert.equal(classify(reissue), 'conflict:ACTIVE_TICKET_EXISTS');
        }
        // Re-issue for S1 succeeds only if it ran after a successful cancel.
        assert.ok(['created', 'conflict:ACTIVE_TICKET_EXISTS'].includes(classify(reissue)));
        if (reissued) assert.ok(cancelled, 're-issued while the first S1 ticket was still active');
        const events = await one(`SELECT
            count(*) FILTER (WHERE e.action = 'CALLED')::int AS called,
            count(*) FILTER (WHERE e.action = 'CANCELLED')::int AS cancelled
          FROM ticket_events e JOIN tickets t USING (ticket_id) WHERE t.session_id = $1`, [sessionId]);
        assert.deepEqual(events, { called: 1, cancelled: cancelled ? 1 : 0 }, 'one event per successful action');
        evidence.cases.at(-1).order = cancelled ? (reissued ? 'cancel → re-issue; call took #2' : 'cancel; call took #2')
          : 'call took #1 → cancel and re-issue refused';
      });
    }
  });

  if (process.env.MQ_EVIDENCE_DIR) {
    const { mkdir, writeFile } = await import('node:fs/promises');
    const { join } = await import('node:path');
    const dir = process.env.MQ_EVIDENCE_DIR;
    await mkdir(dir, { recursive: true });
    const server = await one(`SELECT current_setting('server_version') AS version,
      current_setting('max_connections') AS max_connections`);
    const config = { node: process.version, postgres: server.version, maxConnections: Number(server.max_connections),
      poolMax: 24, rounds: ROUNDS, barrier: 'queue_sessions row held FOR UPDATE until every request waits on it',
      data: 'isolated test schema per run; synthetic profiles C001-C020 (rep_a), D001-D010 (rep_b), S001-S005 (both)',
      accounts: ['staff_01', 'rep_a', 'rep_b'] };
    const write = (name, value) => writeFile(join(dir, name), `${JSON.stringify(value, null, 2)}\n`);
    await write('config.json', config);
    await write('final-data-queries.json', FINAL_QUERIES);
    await write('responses.json', evidence.cases.map(({ final, ...rest }) => rest));
    await write('final-data.json', evidence.cases.map(({ case: c, round, final }) => ({ case: c, round, final })));
  }
});
