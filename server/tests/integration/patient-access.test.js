import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

// WBS 2.5 (Hưng): quyền theo mã hồ sơ với nhiều người đại diện, và đăng xuất.
// Chạy trên app dùng chung, đăng nhập cookie thật, PostgreSQL thật. Không có TEST_DATABASE_URL
// thì bỏ qua rõ ràng, không giả vờ đã đạt. Dữ liệu thêm chỉ nằm trong schema thử tạm.
const migrationsDir = fileURLToPath(new URL('../../../database/migrations/', import.meta.url));
const seedsDir = fileURLToPath(new URL('../../../database/seeds/', import.meta.url));
const ID = {
  staff: '00000000-0000-4000-8000-000000000001',
  repA: '00000000-0000-4000-8000-000000000002',
  repB: '00000000-0000-4000-8000-000000000003',
};
const PROFILES = ['P001', 'P002', 'P003', 'P004'];

// Ma trận mong đợi, ghi trước khi chạy (task 2.5, bước 1).
// P001 dùng chung rep_a + rep_b; P002 riêng rep_a; P003 riêng rep_b; P004 không ai có quyền.
// rep_c là đại diện chưa được cấp hồ sơ nào. Mỗi thao tác trên hồ sơ đều theo cùng một quy tắc.
const MATRIX = {
  rep_a: { P001: 'ALLOW', P002: 'ALLOW', P003: 'DENY', P004: 'DENY' },
  rep_b: { P001: 'ALLOW', P002: 'DENY', P003: 'ALLOW', P004: 'DENY' },
  rep_c: { P001: 'DENY', P002: 'DENY', P003: 'DENY', P004: 'DENY' },
};
const LIST_EXPECTED = { rep_a: ['P001', 'P002'], rep_b: ['P001', 'P003'], rep_c: [] };

test('WBS 2.5: multi-representative access and logout on the shared app with PostgreSQL', {
  skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
  const { default: pg } = await import('pg');
  const { createApp } = await import('../../src/app/app.js');
  const { migrate, seed } = await import('../../src/shared/db/migrations.js');
  const { SESSION_COOKIE_NAME, SESSION_TTL_MS } = await import('../../src/shared/config/session.config.js');
  const schema = `mq_access_${randomUUID().replaceAll('-', '')}`;
  assert.match(schema, /^mq_access_[a-f0-9]{32}$/);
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
  pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL, options: `-c search_path=${schema},public` });
  await migrate(pool, migrationsDir);
  await seed(pool, seedsDir);

  const app = createApp({ pool, config });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  running = { app, server };
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  const one = async (sql, params) => (await pool.query(sql, params)).rows[0];

  // DỮ LIỆU THỬ: rep_c (chưa có hồ sơ) dùng chung hash mật khẩu của rep_a; P004 không ai có quyền.
  await pool.query(`INSERT INTO users (user_id, username, display_name, password_hash, role)
    SELECT $1, 'rep_c', 'Đại diện chưa có hồ sơ', password_hash, 'REPRESENTATIVE' FROM users WHERE username = 'rep_a'`,
  [randomUUID()]);
  await pool.query(`INSERT INTO patient_profiles (code, display_name) VALUES ('P004', 'Người bệnh mô phỏng 04')`);
  const patient = {};
  for (const row of (await pool.query('SELECT patient_id, code FROM patient_profiles')).rows) patient[row.code] = row.patient_id;
  assert.deepEqual(Object.keys(patient).sort(), PROFILES);

  async function request(method, path, { cookie, json, headers: extra = {} } = {}) {
    const headers = { Origin: config.clientOrigin, ...extra };
    if (cookie) headers.Cookie = cookie;
    let body;
    if (json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
    const response = await fetch(base + path, { method, headers, body });
    return { status: response.status, body: await response.json().catch(() => null),
      setCookie: response.headers.getSetCookie() };
  }
  async function login(username, { cookie } = {}) {
    const res = await request('POST', '/auth/login', { cookie, json: { username, password: 'Demo@12345' } });
    assert.equal(res.status, 200, `login ${username}`);
    return { cookie: res.setCookie[0].split(';')[0], setCookie: res.setCookie[0], body: res.body };
  }
  const sidOf = (cookie) => {
    const value = decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1));
    return value.slice(2, value.lastIndexOf('.')); // "s:<sid>.<signature>"
  };
  const storedSession = (cookie) => one('SELECT sess, expire FROM auth_sessions WHERE sid = $1', [sidOf(cookie)]);
  const hasSession = async (cookie) => (await storedSession(cookie)) !== undefined;

  const jar = {};
  for (const who of ['staff_01', 'rep_a', 'rep_b', 'rep_c']) jar[who] = (await login(who)).cookie;
  const as = (who, method, path, json) => request(method, path, { cookie: who ? jar[who] : undefined, json });

  const opened = await as('staff_01', 'POST', '/sessions', {});
  assert.equal(opened.status, 201);
  const sessionId = opened.body.data.sessionId;
  const issueBody = (patientId) => ({ patientId, sessionId, requestId: randomUUID() });

  // Ảnh chụp CSDL: yêu cầu bị từ chối không được làm đổi phiếu, sự kiện, hồ sơ hay quyền.
  const snapshot = () => one(`SELECT
    (SELECT count(*)::int FROM tickets) AS tickets,
    (SELECT count(*)::int FROM ticket_events) AS events,
    (SELECT count(*)::int FROM patient_profiles) AS profiles,
    (SELECT count(*)::int FROM patient_access) AS grants,
    (SELECT coalesce(string_agg(ticket_id::text || ':' || status || ':' || updated_at::text, ',' ORDER BY ticket_id), '') FROM tickets) AS state`);
  async function denied(label, request_, status, code) {
    const before = await snapshot();
    const res = await request_();
    assert.equal(res.status, status, `${label}: status ${res.status}`);
    assert.equal(res.body?.error?.code, code, `${label}: code`);
    assert.equal(res.body?.data, undefined, `${label}: không trả dữ liệu`);
    assert.deepEqual(await snapshot(), before, `${label}: CSDL không đổi`);
  }
  // DỮ LIỆU THỬ: tạo/đóng phiếu bằng SQL để chuẩn bị tình huống; không phải đường đi nghiệp vụ.
  async function waitingTicketFor(code) {
    const existing = await one(`SELECT ticket_id FROM tickets WHERE session_id = $1 AND patient_id = $2
      AND status IN ('WAITING','CALLED','REGISTERING')`, [sessionId, patient[code]]);
    if (existing) return existing.ticket_id;
    const { last_issued_number: number } = await one(`UPDATE queue_sessions
      SET last_issued_number = last_issued_number + 1 WHERE session_id = $1 RETURNING last_issued_number`, [sessionId]);
    return (await one(`INSERT INTO tickets (session_id, patient_id, issued_by_user_id, request_id, number)
      VALUES ($1, $2, $3, $4, $5) RETURNING ticket_id`, [sessionId, patient[code], ID.staff, randomUUID(), number])).ticket_id;
  }
  const cancelAllActive = () => pool.query(`UPDATE tickets SET status = 'CANCELLED', updated_at = statement_timestamp()
    WHERE status IN ('WAITING','CALLED','REGISTERING')`);

  await t.test('MX-01 matrix: account × profile × operation (list, issue, active, view, cancel)', async () => {
    await cancelAllActive();
    // Danh sách hồ sơ theo từng tài khoản; hồ sơ dùng chung phải cùng một patientId.
    for (const [who, codes] of Object.entries(LIST_EXPECTED)) {
      const res = await as(who, 'GET', '/patients');
      assert.equal(res.status, 200, `${who} list`);
      assert.deepEqual(res.body.data.map((p) => p.code).sort(), codes, `${who} list codes`);
      for (const p of res.body.data) assert.equal(p.patientId, patient[p.code], `${who} ${p.code}: cùng patientId`);
    }

    for (const [who, row] of Object.entries(MATRIX)) {
      for (const code of PROFILES) {
        const label = `${who} × ${code}`;
        if (row[code] === 'ALLOW') {
          const issued = await as(who, 'POST', '/tickets', issueBody(patient[code]));
          assert.equal(issued.status, 201, `${label} issue`);
          assert.equal(issued.body.data.ticket.patientId, patient[code], `${label} issue: đúng hồ sơ`);
          const ticketId = issued.body.data.ticket.ticketId;
          const active = await as(who, 'GET', `/tickets/active?patientId=${patient[code]}&sessionId=${sessionId}`);
          assert.equal(active.status, 200, `${label} active`);
          assert.equal(active.body.data.ticket.ticketId, ticketId, `${label} active: đúng phiếu`);
          const view = await as(who, 'GET', `/tickets/${ticketId}`);
          assert.equal(view.status, 200, `${label} view`);
          assert.equal(view.body.data.ticket.ticketId, ticketId, `${label} view: đúng phiếu`);
          const cancelled = await as(who, 'POST', `/tickets/${ticketId}/cancel`);
          assert.equal(cancelled.status, 200, `${label} cancel`);
          assert.equal(cancelled.body.data.ticket.status, 'CANCELLED', `${label} cancel: trạng thái`);
        } else {
          const ticketId = await waitingTicketFor(code);
          await denied(`${label} issue`, () => as(who, 'POST', '/tickets', issueBody(patient[code])), 403, 'FORBIDDEN');
          await denied(`${label} active`, () => as(who, 'GET', `/tickets/active?patientId=${patient[code]}&sessionId=${sessionId}`), 403, 'FORBIDDEN');
          await denied(`${label} view`, () => as(who, 'GET', `/tickets/${ticketId}`), 403, 'FORBIDDEN');
          await denied(`${label} cancel`, () => as(who, 'POST', `/tickets/${ticketId}/cancel`), 403, 'FORBIDDEN');
          assert.equal((await one('SELECT status FROM tickets WHERE ticket_id = $1', [ticketId])).status, 'WAITING', `${label}: phiếu không đổi`);
          await cancelAllActive();
        }
      }
    }

    // STAFF không dùng API hồ sơ/phiếu riêng; người chưa đăng nhập bị chặn từ cổng đầu.
    for (const code of PROFILES) {
      const ticketId = await waitingTicketFor(code);
      await denied(`staff list`, () => as('staff_01', 'GET', '/patients'), 403, 'FORBIDDEN');
      await denied(`staff × ${code} issue`, () => as('staff_01', 'POST', '/tickets', issueBody(patient[code])), 403, 'FORBIDDEN');
      await denied(`staff × ${code} active`, () => as('staff_01', 'GET', `/tickets/active?patientId=${patient[code]}&sessionId=${sessionId}`), 403, 'FORBIDDEN');
      await denied(`staff × ${code} view`, () => as('staff_01', 'GET', `/tickets/${ticketId}`), 403, 'FORBIDDEN');
      await denied(`staff × ${code} cancel`, () => as('staff_01', 'POST', `/tickets/${ticketId}/cancel`), 403, 'FORBIDDEN');
      await denied(`anon list`, () => as(null, 'GET', '/patients'), 401, 'UNAUTHENTICATED');
      await denied(`anon × ${code} issue`, () => as(null, 'POST', '/tickets', issueBody(patient[code])), 401, 'UNAUTHENTICATED');
      await denied(`anon × ${code} view`, () => as(null, 'GET', `/tickets/${ticketId}`), 401, 'UNAUTHENTICATED');
      await denied(`anon × ${code} cancel`, () => as(null, 'POST', `/tickets/${ticketId}/cancel`), 401, 'UNAUTHENTICATED');
      await cancelAllActive();
    }

    // Vận hành quầy chỉ STAFF; bảng công khai ai cũng đọc nhưng không lộ dữ liệu hồ sơ.
    for (const path of [`/queue/waiting?sessionId=${sessionId}`, `/queue/current?sessionId=${sessionId}`]) {
      assert.equal((await as('staff_01', 'GET', path)).status, 200, `staff ${path}`);
      for (const who of ['rep_a', 'rep_b', 'rep_c']) await denied(`${who} ${path}`, () => as(who, 'GET', path), 403, 'FORBIDDEN');
      await denied(`anon ${path}`, () => as(null, 'GET', path), 401, 'UNAUTHENTICATED');
    }
    await waitingTicketFor('P002');
    for (const who of [null, 'staff_01', 'rep_a', 'rep_b', 'rep_c']) {
      const board = await as(who, 'GET', '/public/board');
      assert.equal(board.status, 200, `board ${who ?? 'anon'}`);
      const text = JSON.stringify(board.body);
      for (const secret of [...Object.values(patient), ...PROFILES, 'Người bệnh mô phỏng', ID.repA, ID.repB]) {
        assert.equal(text.includes(secret), false, `board ${who ?? 'anon'}: không lộ ${secret}`);
      }
    }
    await cancelAllActive();
  });

  await t.test('MX-02 two representatives of the same profile: rights follow the patient, not who issued', async () => {
    await cancelAllActive();
    const profilesBefore = (await snapshot()).profiles;
    const p1Before = (await one('SELECT count(*)::int AS n FROM tickets WHERE session_id = $1 AND patient_id = $2', [sessionId, patient.P001])).n;
    for (const [issuer, other] of [['rep_a', 'rep_b'], ['rep_b', 'rep_a']]) {
      const issued = await as(issuer, 'POST', '/tickets', issueBody(patient.P001));
      assert.equal(issued.status, 201);
      const ticket = issued.body.data.ticket;
      const seen = await as(other, 'GET', `/tickets/active?patientId=${patient.P001}&sessionId=${sessionId}`);
      assert.equal(seen.status, 200);
      assert.deepEqual(seen.body.data.ticket, ticket, `${other} thấy đúng phiếu do ${issuer} lấy`);
      const viewed = await as(other, 'GET', `/tickets/${ticket.ticketId}`);
      assert.equal(viewed.status, 200);
      assert.equal(viewed.body.data.ticket.patientId, patient.P001);
      const again = await as(other, 'POST', '/tickets', issueBody(patient.P001));
      assert.equal(again.status, 409);
      assert.equal(again.body.error.code, 'ACTIVE_TICKET_EXISTS');
      assert.deepEqual(again.body.error.details, { ticketId: ticket.ticketId });
      const cancelled = await as(other, 'POST', `/tickets/${ticket.ticketId}/cancel`);
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.data.ticket.ticketId, ticket.ticketId);
      const row = await one(`SELECT t.issued_by_user_id, t.patient_id, u.username AS canceller FROM tickets t
        JOIN ticket_events e ON e.ticket_id = t.ticket_id AND e.action = 'CANCELLED'
        JOIN users u ON u.user_id = e.actor_user_id WHERE t.ticket_id = $1`, [ticket.ticketId]);
      assert.equal(row.canceller, other, 'sự kiện CANCELLED ghi người thật sự hủy');
      assert.equal(row.patient_id, patient.P001);
      assert.equal(row.issued_by_user_id, issuer === 'rep_a' ? ID.repA : ID.repB, 'người lấy số không đổi');
    }
    const count = await one('SELECT count(*)::int AS n FROM tickets WHERE session_id = $1 AND patient_id = $2', [sessionId, patient.P001]);
    assert.equal(count.n - p1Before, 2, 'đúng hai phiếu mới cho hai vòng, không phiếu thừa');
    assert.equal((await snapshot()).profiles, profilesBefore, 'không tạo danh tính hồ sơ mới');
  });

  await t.test('MX-03 swapping ticketId, patientId or extra fields for data outside the grant changes nothing', async () => {
    await cancelAllActive();
    const issued = await as('rep_a', 'POST', '/tickets', issueBody(patient.P002));
    assert.equal(issued.status, 201);
    const foreign = issued.body.data.ticket.ticketId; // chỉ rep_a có quyền
    const own = (await as('rep_b', 'POST', '/tickets', issueBody(patient.P003))).body.data.ticket.ticketId;

    await denied('rep_b xem phiếu của P002', () => as('rep_b', 'GET', `/tickets/${foreign}`), 403, 'FORBIDDEN');
    await denied('rep_b hủy phiếu của P002', () => as('rep_b', 'POST', `/tickets/${foreign}/cancel`), 403, 'FORBIDDEN');
    await denied('rep_b lấy số với patientId của P002', () => as('rep_b', 'POST', '/tickets', issueBody(patient.P002)), 403, 'FORBIDDEN');
    await denied('rep_b hỏi phiếu hoạt động của P002',
      () => as('rep_b', 'GET', `/tickets/active?patientId=${patient.P002}&sessionId=${sessionId}`), 403, 'FORBIDDEN');
    await denied('rep_b thêm ticketId lạ vào truy vấn phiếu hoạt động',
      () => as('rep_b', 'GET', `/tickets/active?patientId=${patient.P003}&sessionId=${sessionId}&ticketId=${foreign}`), 400, 'VALIDATION_ERROR');
    await denied('rep_b thêm userId/issuedBy vào thân yêu cầu',
      () => as('rep_b', 'POST', '/tickets', { ...issueBody(patient.P003), userId: ID.repA, issuedBy: ID.repA }), 400, 'VALIDATION_ERROR');
    await denied('rep_b hủy kèm thân yêu cầu giả patientId', () => as('rep_b', 'POST', `/tickets/${own}/cancel`, { patientId: patient.P002 }), 400, 'VALIDATION_ERROR');
    await denied('ticketId không tồn tại', () => as('rep_b', 'GET', `/tickets/${randomUUID()}`), 404, 'NOT_FOUND');
    await denied('ticketId sai định dạng', () => as('rep_b', 'GET', '/tickets/not-a-uuid'), 400, 'VALIDATION_ERROR');
    await denied('hủy phiếu không tồn tại', () => as('rep_b', 'POST', `/tickets/${randomUUID()}/cancel`), 404, 'NOT_FOUND');

    // Phiếu của P002 và P003 vẫn nguyên trạng, và mỗi chủ vẫn dùng được phiếu của mình.
    const states = await pool.query('SELECT ticket_id, status FROM tickets WHERE ticket_id = ANY($1) ORDER BY ticket_id', [[foreign, own]]);
    assert.ok(states.rows.every((r) => r.status === 'WAITING'));
    assert.equal((await as('rep_a', 'GET', `/tickets/${foreign}`)).status, 200);
    assert.equal((await as('rep_b', 'GET', `/tickets/${own}`)).status, 200);
    await cancelAllActive();
  });

  await t.test('LO-01 logout destroys the server session, clears the cookie and the old cookie gets 401', async () => {
    await cancelAllActive();
    for (const who of ['rep_a', 'staff_01']) {
      const { cookie } = await login(who);
      assert.equal((await request('GET', '/auth/me', { cookie })).status, 200, `${who} /auth/me trước khi đăng xuất`);
      assert.equal(await hasSession(cookie), true, `${who}: có bản ghi phiên trong store`);

      const before = await snapshot();
      const out = await request('POST', '/auth/logout', { cookie });
      assert.equal(out.status, 200, `${who} logout`);
      assert.deepEqual(out.body, { data: null });
      assert.match(out.setCookie[0], new RegExp(`^${SESSION_COOKIE_NAME}=;`), 'cookie bị xóa');
      assert.match(out.setCookie[0], /Expires=Thu, 01 Jan 1970/);
      assert.equal(await hasSession(cookie), false, `${who}: bản ghi phiên đã bị hủy phía server`);
      assert.deepEqual(await snapshot(), before, 'đăng xuất không đổi dữ liệu nghiệp vụ');

      // Cookie cũ (kể cả đã bị sao chép) không còn dùng được ở bất kỳ API riêng nào.
      const replays = [['GET', '/auth/me'], ['GET', '/patients'], ['GET', '/sessions/current'], ['GET', '/queue/waiting'],
        ['GET', `/tickets/active?patientId=${patient.P001}&sessionId=${sessionId}`], ['POST', '/tickets', issueBody(patient.P001)],
        ['POST', `/tickets/${randomUUID()}/cancel`], ['POST', '/auth/logout']];
      for (const [method, path, json] of replays) {
        const res = await request(method, path, { cookie, json });
        assert.equal(res.status, 401, `${who} ${method} ${path} bằng cookie cũ`);
        assert.equal(res.body.error.code, 'UNAUTHENTICATED');
        assert.equal(res.body.data, undefined);
      }
    }
  });

  await t.test('LO-02 logout needs a session and takes no body; a bad request keeps the session alive', async () => {
    assert.equal((await request('POST', '/auth/logout')).status, 401, 'không cookie');
    assert.equal((await request('POST', '/auth/logout', { cookie: `${SESSION_COOKIE_NAME}=s%3Aforged.garbage` })).status, 401, 'cookie giả');
    assert.equal((await request('POST', '/auth/logout', { json: {} })).status, 401, 'chưa đăng nhập: 401 trước 400');
    const { cookie } = await login('rep_b');
    const bad = await request('POST', '/auth/logout', { cookie, json: { all: true } });
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error.code, 'VALIDATION_ERROR');
    assert.equal(await hasSession(cookie), true, 'yêu cầu sai không làm mất phiên');
    assert.equal((await request('GET', '/auth/me', { cookie })).status, 200);
    assert.equal((await request('POST', '/auth/logout', { cookie })).status, 200);
  });

  await t.test('LO-03 logout only ends the caller\'s own session; other users and other browsers stay signed in', async () => {
    const a1 = (await login('rep_a')).cookie;
    const a2 = (await login('rep_a')).cookie; // cùng tài khoản, trình duyệt khác
    const b1 = (await login('rep_b')).cookie;
    assert.notEqual(sidOf(a1), sidOf(a2));
    assert.equal((await request('POST', '/auth/logout', { cookie: a1 })).status, 200);
    assert.equal((await request('GET', '/auth/me', { cookie: a1 })).status, 401);
    assert.equal((await request('GET', '/auth/me', { cookie: a2 })).status, 200, 'phiên khác của cùng tài khoản không bị hủy');
    assert.equal((await request('GET', '/auth/me', { cookie: b1 })).status, 200, 'tài khoản khác không bị ảnh hưởng');
    await request('POST', '/auth/logout', { cookie: a2 });
    await request('POST', '/auth/logout', { cookie: b1 });
  });

  await t.test('LO-04 new login after logout gets a NEW session id; the old one stays dead', async () => {
    const first = (await login('rep_a')).cookie;
    await request('POST', '/auth/logout', { cookie: first });
    const second = (await login('rep_a')).cookie;
    assert.notEqual(sidOf(first), sidOf(second));
    assert.equal((await request('GET', '/auth/me', { cookie: first })).status, 401);
    assert.equal((await request('GET', '/auth/me', { cookie: second })).status, 200);
    await request('POST', '/auth/logout', { cookie: second });
  });

  await t.test('SW-01 switching account in the same browser keeps nothing of the previous account', async () => {
    await cancelAllActive();
    const privateA = (await as('rep_a', 'POST', '/tickets', issueBody(patient.P002))).body.data.ticket.ticketId;
    const browser = (await login('rep_a')).cookie; // trình duyệt đang giữ phiên của rep_a
    assert.equal((await request('GET', '/patients', { cookie: browser })).body.data.length, 2);

    // Đăng nhập tài khoản khác khi cookie cũ vẫn còn: phải có phiên mới, phiên cũ bị hủy.
    const switched = await login('rep_b', { cookie: browser });
    assert.notEqual(sidOf(switched.cookie), sidOf(browser));
    assert.equal(await hasSession(browser), false, 'phiên của rep_a đã bị hủy phía server');
    assert.equal((await request('GET', '/auth/me', { cookie: browser })).status, 401);
    const me = await request('GET', '/auth/me', { cookie: switched.cookie });
    assert.equal(me.body.data.userId, ID.repB);
    const list = await request('GET', '/patients', { cookie: switched.cookie });
    assert.deepEqual(list.body.data.map((p) => p.code).sort(), ['P001', 'P003'], 'không thấy P002 của rep_a');
    await denied('phiên mới không đọc được phiếu riêng của rep_a', () => request('GET', `/tickets/${privateA}`, { cookie: switched.cookie }), 403, 'FORBIDDEN');
    await denied('phiên mới không hủy được phiếu riêng của rep_a', () => request('POST', `/tickets/${privateA}/cancel`, { cookie: switched.cookie }), 403, 'FORBIDDEN');

    // Phiên mới chỉ chứa định danh mới, không mang trạng thái nào từ phiên cũ.
    const stored = await storedSession(switched.cookie);
    assert.deepEqual(Object.keys(stored.sess).sort(), ['cookie', 'expiresAt', 'userId']);
    assert.equal(stored.sess.userId, ID.repB);
    await request('POST', '/auth/logout', { cookie: switched.cookie });
    await cancelAllActive();
  });

  await t.test('EX-01 absolute 8h expiry is fixed at login, never extended by activity, and expired sessions are destroyed', async () => {
    const t0 = Date.now();
    const { cookie, setCookie, body } = await login('rep_a');
    const t1 = Date.now();
    const expiresAt = Date.parse(body.data.expiresAt);
    assert.ok(expiresAt - SESSION_TTL_MS >= t0 - 1 && expiresAt - SESSION_TTL_MS <= t1 + 1, 'hết hạn = lúc đăng nhập + 8 giờ');
    assert.ok(Math.abs(Date.parse(/Expires=([^;]+)/.exec(setCookie)[1]) - expiresAt) < 1000, 'cookie hết hạn cùng lúc với phiên');

    const first = await storedSession(cookie);
    for (let i = 0; i < 3; i += 1) assert.equal((await request('GET', '/patients', { cookie })).status, 200);
    const later = await storedSession(cookie);
    assert.equal(later.sess.expiresAt, first.sess.expiresAt, 'hoạt động không gia hạn expiresAt');
    assert.equal(later.expire.getTime(), first.expire.getTime(), 'hoạt động không gia hạn bản ghi trong store');

    // Thời gian kiểm soát được: lùi expiresAt về quá khứ thay vì chờ 8 giờ.
    await pool.query(`UPDATE auth_sessions SET sess = jsonb_set(sess::jsonb, '{expiresAt}', to_jsonb($2::text))::json WHERE sid = $1`,
      [sidOf(cookie), new Date(Date.now() - 1000).toISOString()]);
    const res = await request('GET', '/patients', { cookie });
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'UNAUTHENTICATED');
    assert.equal(await hasSession(cookie), false, 'phiên hết hạn bị xóa khỏi store');

    // Phiên hết hạn không thể "đăng xuất" để thành công, và đăng nhập lại cho hạn 8 giờ mới.
    const stale = (await login('rep_b')).cookie;
    await pool.query(`UPDATE auth_sessions SET sess = jsonb_set(sess::jsonb, '{expiresAt}', to_jsonb($2::text))::json WHERE sid = $1`,
      [sidOf(stale), new Date(Date.now() - 1000).toISOString()]);
    assert.equal((await request('POST', '/auth/logout', { cookie: stale })).status, 401);
    const fresh = await login('rep_b');
    assert.ok(Date.parse(fresh.body.data.expiresAt) > Date.now() + SESSION_TTL_MS - 60_000);
    await request('POST', '/auth/logout', { cookie: fresh.cookie });
  });

  // ---------------------------------------------------------------------------------------------
  // WBS 3.4 (Hưng): ma trận truy cập trái quyền trên các API tích hợp. Mở rộng MX/LO/SW/EX ở trên.
  // Quyền kỳ vọng lấy từ docs/api/openapi.yaml (x-access): PUBLIC, AUTH, REP, STAFF.
  // Mỗi ca trái quyền kiểm tra cả mã trả về lẫn việc CSDL không đổi; mỗi ca có bước đối chứng cho
  // thấy yêu cầu hợp lệ thì chạy được, để loại trường hợp "bị từ chối chỉ vì trạng thái sai".
  // ---------------------------------------------------------------------------------------------
  const FOREIGN = ['rep_b', 'rep_c']; // không có quyền với P002
  // DỮ LIỆU THỬ: đưa phiếu về trạng thái cần thử bằng SQL; thời gian lùi để hợp ràng buộc và quá hạn no-show.
  async function ticketIn(code, status) {
    await cancelAllActive();
    const id = await waitingTicketFor(code);
    if (status !== 'WAITING') {
      await pool.query(`UPDATE tickets SET status = $2::text,
        created_at = created_at - interval '10 minutes',
        last_called_at = CASE WHEN $2::text IN ('CALLED', 'REGISTERING') THEN statement_timestamp() - interval '5 minutes' ELSE last_called_at END,
        updated_at = statement_timestamp() WHERE ticket_id = $1`, [id, status]);
    }
    return id;
  }
  const ticketStatus = async (id) => (await one('SELECT status FROM tickets WHERE ticket_id = $1', [id])).status;
  const sessionRow = () => one(`SELECT status, last_issued_number, stopped_at, closed_at,
    (SELECT count(*)::int FROM queue_sessions) AS sessions FROM queue_sessions WHERE session_id = $1`, [sessionId]);
  const TICKET_KEYS = ['createdAt', 'lastCalledAt', 'number', 'patientId', 'sessionId', 'status', 'ticketId', 'updatedAt'];

  await t.test('AM-01 queue operations are STAFF-only: no other caller changes a ticket (write endpoints)', async () => {
    const writes = [
      ['call-next', 'WAITING', () => ['POST', '/queue/call-next', { sessionId }], 'CALLED'],
      ['recall', 'CALLED', (id) => ['POST', `/queue/tickets/${id}/recall`], 'CALLED'],
      ['start', 'CALLED', (id) => ['POST', `/queue/tickets/${id}/start`], 'REGISTERING'],
      ['complete', 'REGISTERING', (id) => ['POST', `/queue/tickets/${id}/complete`], 'COMPLETED'],
      ['no-show', 'CALLED', (id) => ['POST', `/queue/tickets/${id}/no-show`], 'NO_SHOW'],
    ];
    for (const [name, state, build, after] of writes) {
      const ticketId = await ticketIn('P002', state);
      for (const who of [null, 'rep_a', 'rep_b', 'rep_c']) {
        const [method, path, json] = build(ticketId);
        const label = `${who ?? 'anon'} ${name}`;
        await denied(label, () => as(who, method, path, json), who ? 403 : 401, who ? 'FORBIDDEN' : 'UNAUTHENTICATED');
        assert.equal(await ticketStatus(ticketId), state, `${label}: phiếu vẫn ở ${state}`);
      }
      // Đối chứng: cùng yêu cầu do STAFF gửi thì chạy được, nên các lần từ chối ở trên là do quyền.
      const [method, path, json] = build(ticketId);
      const ok = await as('staff_01', method, path, json);
      assert.equal(ok.status, 200, `staff ${name}: ${JSON.stringify(ok.body)}`);
      assert.equal(await ticketStatus(ticketId), after, `staff ${name}: phiếu sang ${after}`);
    }
    await cancelAllActive();
  });

  await t.test('AM-02 ticket in any status: a foreign caller gets 403 for view and cancel, never a status-based answer', async () => {
    for (const status of ['WAITING', 'CALLED', 'REGISTERING', 'COMPLETED', 'CANCELLED', 'NO_SHOW']) {
      const ticketId = await ticketIn('P002', status);
      for (const who of [...FOREIGN, 'staff_01', null]) {
        const code = who === null ? 401 : 403;
        const err = who === null ? 'UNAUTHENTICATED' : 'FORBIDDEN';
        // 403 phải đến trước kiểm tra trạng thái: không được trả 409 INVALID_STATE (lộ trạng thái phiếu của người khác).
        await denied(`${who ?? 'anon'} xem phiếu ${status}`, () => as(who, 'GET', `/tickets/${ticketId}`), code, err);
        await denied(`${who ?? 'anon'} hủy phiếu ${status}`, () => as(who, 'POST', `/tickets/${ticketId}/cancel`), code, err);
      }
      assert.equal(await ticketStatus(ticketId), status, `phiếu ${status} không đổi`);
      const own = await as('rep_a', 'GET', `/tickets/${ticketId}`);
      assert.equal(own.status, 200, `chủ hồ sơ xem phiếu ${status}`);
      assert.equal(own.body.data.ticket.status, status);
      assert.equal(own.body.data.waitingAhead === null, status !== 'WAITING', 'waitingAhead chỉ có khi WAITING');
    }
    await cancelAllActive();
  });

  await t.test('AM-03 tickets of an earlier (closed) session keep the same rules', async () => {
    // DỮ LIỆU THỬ: một phiên đã đóng (đúng ràng buộc vòng đời) có một phiếu COMPLETED của P002.
    const old = await one(`INSERT INTO queue_sessions (status, opened_by, stopped_by, stopped_at, closed_by, closed_at, last_issued_number)
      VALUES ('CLOSED', $1, $1, statement_timestamp(), $1, statement_timestamp(), 1) RETURNING session_id`, [ID.staff]);
    assert.ok(old?.session_id, 'tạo được phiên đã đóng để thử');
    const row = await one(`INSERT INTO tickets (session_id, patient_id, issued_by_user_id, request_id, number, status)
      VALUES ($1, $2, $3, $4, 1, 'COMPLETED') RETURNING ticket_id`, [old.session_id, patient.P002, ID.staff, randomUUID()]);
    assert.equal((await as('rep_a', 'GET', `/tickets/${row.ticket_id}`)).status, 200, 'chủ hồ sơ vẫn xem được phiếu phiên cũ');
    for (const who of [...FOREIGN, 'staff_01']) {
      await denied(`${who} xem phiếu phiên cũ`, () => as(who, 'GET', `/tickets/${row.ticket_id}`), 403, 'FORBIDDEN');
      await denied(`${who} hủy phiếu phiên cũ`, () => as(who, 'POST', `/tickets/${row.ticket_id}/cancel`), 403, 'FORBIDDEN');
    }
    await denied('rep_b lấy số vào phiên cũ cho hồ sơ P002',
      () => as('rep_b', 'POST', '/tickets', { patientId: patient.P002, sessionId: old.session_id, requestId: randomUUID() }), 403, 'FORBIDDEN');
  });

  await t.test('AM-04 rights are read from the database on every request, not cached in the session', async () => {
    await cancelAllActive();
    const mine = (await as('rep_b', 'POST', '/tickets', issueBody(patient.P003))).body.data.ticket.ticketId;
    assert.equal((await as('rep_b', 'GET', `/tickets/${mine}`)).status, 200);

    // Thu hồi quyền khi phiên vẫn còn: bị từ chối ngay, không cần đăng nhập lại.
    await pool.query('DELETE FROM patient_access WHERE user_id = $1 AND patient_id = $2', [ID.repB, patient.P003]);
    await denied('rep_b xem phiếu sau khi bị thu hồi P003', () => as('rep_b', 'GET', `/tickets/${mine}`), 403, 'FORBIDDEN');
    await denied('rep_b hủy phiếu sau khi bị thu hồi P003', () => as('rep_b', 'POST', `/tickets/${mine}/cancel`), 403, 'FORBIDDEN');
    await denied('rep_b lấy số cho P003 sau khi bị thu hồi', () => as('rep_b', 'POST', '/tickets', issueBody(patient.P003)), 403, 'FORBIDDEN');
    assert.deepEqual((await as('rep_b', 'GET', '/patients')).body.data.map((p) => p.code), ['P001']);
    await pool.query('INSERT INTO patient_access (user_id, patient_id) VALUES ($1, $2)', [ID.repB, patient.P003]);
    assert.equal((await as('rep_b', 'GET', `/tickets/${mine}`)).status, 200, 'cấp lại quyền thì dùng lại được');

    // Cấp quyền mới có hiệu lực ngay, và thu hồi thì mất ngay.
    const p002 = await ticketIn('P002', 'WAITING');
    await denied('rep_c chưa có quyền P002', () => as('rep_c', 'GET', `/tickets/${p002}`), 403, 'FORBIDDEN');
    const rep_c = (await one('SELECT user_id FROM users WHERE username = $1', ['rep_c'])).user_id;
    await pool.query('INSERT INTO patient_access (user_id, patient_id) VALUES ($1, $2)', [rep_c, patient.P002]);
    assert.equal((await as('rep_c', 'GET', `/tickets/${p002}`)).status, 200, 'được cấp P002 thì xem được');
    await pool.query('DELETE FROM patient_access WHERE user_id = $1 AND patient_id = $2', [rep_c, patient.P002]);
    await denied('rep_c bị thu hồi P002', () => as('rep_c', 'GET', `/tickets/${p002}`), 403, 'FORBIDDEN');

    // Vai trò cũng đọc từ CSDL: đổi vai trò thì quyền theo vai trò đổi ngay; người dùng bị xóa thì 401.
    const temp = randomUUID();
    await pool.query(`INSERT INTO users (user_id, username, display_name, password_hash, role)
      SELECT $1, 'rep_tmp', 'Tài khoản tạm', password_hash, 'REPRESENTATIVE' FROM users WHERE username = 'rep_a'`, [temp]);
    const tmp = (await login('rep_tmp')).cookie;
    assert.equal((await request('GET', '/patients', { cookie: tmp })).status, 200);
    const waiting = `/queue/waiting?sessionId=${sessionId}`;
    await denied('đại diện chưa là nhân viên gọi API quầy', () => request('GET', waiting, { cookie: tmp }), 403, 'FORBIDDEN');
    await pool.query(`UPDATE users SET role = 'STAFF' WHERE user_id = $1`, [temp]);
    await denied('đổi sang STAFF: API hồ sơ bị từ chối ngay', () => request('GET', '/patients', { cookie: tmp }), 403, 'FORBIDDEN');
    assert.equal((await request('GET', waiting, { cookie: tmp })).status, 200, 'đổi sang STAFF: API quầy mở ngay');
    await pool.query('DELETE FROM users WHERE user_id = $1', [temp]);
    await denied('người dùng bị xóa: phiên cũ bị từ chối', () => request('GET', '/auth/me', { cookie: tmp }), 401, 'UNAUTHENTICATED');
    assert.equal(await hasSession(tmp), false, 'phiên của người dùng đã xóa bị hủy khỏi store');
    await cancelAllActive();
  });

  await t.test('AM-05 identity comes only from the server session: forged cookies, headers, query and body fields are ignored', async () => {
    const ticketId = await ticketIn('P002', 'WAITING');
    const own = await login('rep_b');
    const sid = sidOf(own.cookie);
    const forged = [
      `${SESSION_COOKIE_NAME}=s%3A${sid}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, // đúng sid, sai chữ ký
      `${SESSION_COOKIE_NAME}=${sid}`, // sid trần, không ký
      `${SESSION_COOKIE_NAME}=s%3A${randomUUID()}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`, // sid không tồn tại
    ];
    for (const cookie of forged) {
      for (const [method, path] of [['GET', '/auth/me'], ['GET', '/patients'], ['GET', `/tickets/${ticketId}`], ['GET', '/queue/waiting'], ['GET', '/sessions/current']]) {
        await denied(`cookie giả ${method} ${path}`, () => request(method, path, { cookie }), 401, 'UNAUTHENTICATED');
      }
    }
    // Tự khai vai trò/người dùng qua header, query hoặc thân yêu cầu không đổi người gọi.
    const claim = { 'X-User-Id': ID.staff, 'X-Role': 'STAFF', 'X-Forwarded-User': 'staff_01', Authorization: `Bearer ${ID.staff}` };
    await denied('rep_b tự khai STAFF qua header gọi API quầy',
      () => request('GET', `/queue/waiting?role=STAFF&userId=${ID.staff}`, { cookie: own.cookie, headers: claim }), 403, 'FORBIDDEN');
    await denied('người chưa đăng nhập tự khai STAFF',
      () => request('GET', '/queue/waiting', { headers: claim }), 401, 'UNAUTHENTICATED');
    await denied('rep_b tự khai là rep_a qua header xem phiếu P002',
      () => request('GET', `/tickets/${ticketId}`, { cookie: own.cookie, headers: { 'X-User-Id': ID.repA } }), 403, 'FORBIDDEN');
    const list = await request('GET', `/patients?userId=${ID.repA}`, { cookie: own.cookie, headers: { 'X-User-Id': ID.repA } });
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.data.map((p) => p.code).sort(), ['P001', 'P003'], 'danh sách vẫn theo phiên, không theo userId tự khai');
    await request('POST', '/auth/logout', { cookie: own.cookie });
    await cancelAllActive();
  });

  await t.test('AM-06 hostile identifiers and origins are rejected without changing data or failing with 5xx', async () => {
    const ticketId = await ticketIn('P002', 'WAITING');
    const lower = ticketId.toLowerCase();
    const bad = ["' OR '1'='1", '1; DROP TABLE tickets;--', '../../etc/passwd', '%00', 'x'.repeat(400), '00000000-0000-0000-0000-00000000000g'];
    for (const value of bad) {
      for (const who of ['rep_a', 'rep_b']) {
        const label = `${who} id=${value.slice(0, 20)}`;
        await denied(`${label} xem`, () => as(who, 'GET', `/tickets/${encodeURIComponent(value)}`), 400, 'VALIDATION_ERROR');
        await denied(`${label} hủy`, () => as(who, 'POST', `/tickets/${encodeURIComponent(value)}/cancel`), 400, 'VALIDATION_ERROR');
        await denied(`${label} patientId`, () => as(who, 'GET', `/tickets/active?patientId=${encodeURIComponent(value)}&sessionId=${sessionId}`), 400, 'VALIDATION_ERROR');
        await denied(`${label} lấy số`, () => as(who, 'POST', '/tickets', { patientId: value, sessionId, requestId: randomUUID() }), 400, 'VALIDATION_ERROR');
      }
      await denied(`staff id=${value.slice(0, 20)} quầy`, () => as('staff_01', 'POST', `/queue/tickets/${encodeURIComponent(value)}/start`), 400, 'VALIDATION_ERROR');
    }
    // Chữ HOA của cùng UUID vẫn là cùng một phiếu: không được vượt qua kiểm tra quyền, cũng không bị khóa oan chủ phiếu.
    await denied('rep_b xem phiếu P002 bằng UUID viết hoa', () => as('rep_b', 'GET', `/tickets/${lower.toUpperCase()}`), 403, 'FORBIDDEN');
    assert.equal((await as('rep_a', 'GET', `/tickets/${lower.toUpperCase()}`)).status, 200, 'chủ hồ sơ dùng UUID viết hoa');
    // Tham số lặp hoặc dạng mảng: không được hiểu thành "mọi hồ sơ" hay lấy hồ sơ đầu tiên của người khác.
    const arrayQueries = [
      `patientId=${patient.P003}&patientId=${patient.P002}&sessionId=${sessionId}`,
      `patientId[]=${patient.P002}&sessionId=${sessionId}`,
      `patientId=${patient.P002}&patientId=${patient.P003}&sessionId=${sessionId}`,
    ];
    for (const query of arrayQueries) {
      const before = await snapshot();
      const res = await as('rep_b', 'GET', `/tickets/active?${query}`);
      assert.ok([400, 403].includes(res.status), `rep_b ?${query.slice(0, 30)}: status ${res.status}`);
      assert.equal(res.body?.data, undefined, 'không trả dữ liệu');
      assert.deepEqual(await snapshot(), before);
    }
    // Nguồn yêu cầu: ghi từ Origin lạ hoặc trình duyệt thiếu Origin bị chặn trước mọi nghiệp vụ, kể cả với chủ hồ sơ hợp lệ.
    const own = await ticketIn('P003', 'WAITING');
    await cancelAllActive();
    for (const [label, headers] of [['Origin lạ', { Origin: 'https://evil.example' }], ['Origin null', { Origin: 'null' }]]) {
      await denied(`rep_b lấy số với ${label}`, () => request('POST', '/tickets',
        { cookie: jar.rep_b, json: issueBody(patient.P003), headers }), 403, 'FORBIDDEN');
      await denied(`rep_b hủy với ${label}`, () => request('POST', `/tickets/${own}/cancel`, { cookie: jar.rep_b, headers }), 403, 'FORBIDDEN');
      await denied(`staff gọi quầy với ${label}`, () => request('POST', '/queue/call-next', { cookie: jar.staff_01, json: { sessionId }, headers }), 403, 'FORBIDDEN');
    }
    const noOrigin = await fetch(`${base}/tickets`, { method: 'POST', headers: { Cookie: jar.rep_b, 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
      body: JSON.stringify(issueBody(patient.P003)) });
    assert.equal(noOrigin.status, 403, 'trình duyệt thiếu Origin');
    await cancelAllActive();
  });

  await t.test('AM-07 no existence oracle for profiles: unknown and out-of-grant patientId answer identically', async () => {
    const unknown = randomUUID();
    const pair = async (build) => {
      const a = await build(patient.P002);
      const b = await build(unknown);
      assert.equal(a.status, b.status, 'cùng mã trạng thái');
      assert.deepEqual(a.body, b.body, 'cùng nội dung lỗi');
      assert.equal(a.status, 403);
    };
    await pair((id) => as('rep_b', 'POST', '/tickets', { patientId: id, sessionId, requestId: randomUUID() }));
    await pair((id) => as('rep_b', 'GET', `/tickets/active?patientId=${id}&sessionId=${sessionId}`));
  });

  await t.test('AM-08 JSON exposure: private fields stay out of responses to every role, and /public/board is a fixed allowlist', async () => {
    const ticketId = await ticketIn('P002', 'CALLED');
    // Phiếu: đúng tám trường, không có issued_by_user_id, request_id hay định danh người dùng.
    const view = await as('rep_a', 'GET', `/tickets/${ticketId}`);
    assert.deepEqual(Object.keys(view.body.data).sort(), ['ticket', 'waitingAhead']);
    assert.deepEqual(Object.keys(view.body.data.ticket).sort(), TICKET_KEYS);
    for (const secret of [ID.staff, ID.repA, ID.repB, 'issued', 'request', 'username', 'password', 'scrypt']) {
      assert.equal(JSON.stringify(view.body).includes(secret), false, `phiếu không lộ ${secret}`);
    }
    // Đăng nhập, /auth/me, /patients, /sessions/current: đúng trường, không có hash hay thông tin người khác.
    const loginRes = await request('POST', '/auth/login', { json: { username: 'rep_a', password: 'Demo@12345' } });
    assert.deepEqual(Object.keys(loginRes.body.data).sort(), ['expiresAt', 'user']);
    assert.deepEqual(Object.keys(loginRes.body.data.user).sort(), ['displayName', 'role', 'userId']);
    assert.equal(/scrypt|password|hash/i.test(JSON.stringify(loginRes.body)), false, 'đăng nhập không lộ mật khẩu hay hash');
    const me = await as('rep_a', 'GET', '/auth/me');
    assert.deepEqual(Object.keys(me.body.data).sort(), ['displayName', 'role', 'userId']);
    const own = await as('rep_a', 'GET', '/patients');
    for (const p of own.body.data) assert.deepEqual(Object.keys(p).sort(), ['code', 'displayName', 'patientId']);
    for (const who of ['rep_a', 'rep_b', 'rep_c', 'staff_01']) {
      const res = await as(who, 'GET', '/sessions/current');
      assert.equal(res.status, 200, `${who} đọc phiên hiện tại (AUTH)`);
      assert.deepEqual(Object.keys(res.body.data).sort(), ['closedAt', 'lastIssuedNumber', 'openedAt', 'sessionId', 'status', 'stoppedAt']);
    }
    await denied('chưa đăng nhập đọc phiên hiện tại', () => as(null, 'GET', '/sessions/current'), 401, 'UNAUTHENTICATED');
    // Lỗi: chỉ { error: { code, message[, details] } }, không nhắc mã phiếu, hồ sơ hay người dùng của người khác.
    const errors = [
      await as('rep_b', 'GET', `/tickets/${ticketId}`),
      await as('rep_b', 'POST', `/tickets/${ticketId}/cancel`),
      await as('rep_b', 'GET', '/queue/waiting'),
      await as(null, 'GET', `/tickets/${ticketId}`),
    ];
    for (const res of errors) {
      assert.deepEqual(Object.keys(res.body), ['error']);
      assert.ok(Object.keys(res.body.error).every((k) => ['code', 'message', 'details'].includes(k)));
      for (const secret of [ticketId, patient.P002, 'P002', ID.repA, ID.staff, 'rep_a', 'staff_01']) {
        assert.equal(JSON.stringify(res.body).includes(secret), false, `lỗi không lộ ${secret}`);
      }
    }
    // Bảng công khai: allowlist cố định; tham số tự thêm không lọc hay lộ dữ liệu riêng; không phụ thuộc người gọi.
    const plain = await as(null, 'GET', '/public/board');
    assert.deepEqual(Object.keys(plain.body.data).sort(), ['currentTicket', 'updatedAt', 'waitingNumbers']);
    assert.deepEqual(Object.keys(plain.body.data.currentTicket).sort(), ['number', 'status'], 'phiếu đang gọi chỉ có số và trạng thái');
    for (const who of [null, 'rep_a', 'rep_b', 'rep_c', 'staff_01']) {
      const probe = await as(who, 'GET', `/public/board?patientId=${patient.P002}&ticketId=${ticketId}&userId=${ID.repA}&sessionId=${sessionId}`);
      assert.equal(probe.status, 200);
      assert.deepEqual({ ...probe.body.data, updatedAt: null }, { ...plain.body.data, updatedAt: null }, `${who ?? 'anon'}: tham số thêm không đổi bảng`);
      const text = JSON.stringify(probe.body);
      for (const secret of [ticketId, sessionId, ...Object.values(patient), ...PROFILES, ID.repA, ID.repB, ID.staff, 'rep_a', 'issued', 'requestId']) {
        assert.equal(text.includes(secret), false, `bảng công khai (${who ?? 'anon'}) không lộ ${secret}`);
      }
    }
    await cancelAllActive();
  });

  // Chạy CUỐI: ca này đóng phiên dùng chung để có đối chứng cho thao tác STAFF.
  await t.test('AM-09 session lifecycle writes are STAFF-only: open, stop and close change nothing for other callers', async () => {
    await cancelAllActive();
    const before = await sessionRow();
    for (const who of [null, 'rep_a', 'rep_b', 'rep_c']) {
      const err = who ? 403 : 401;
      const code = who ? 'FORBIDDEN' : 'UNAUTHENTICATED';
      await denied(`${who ?? 'anon'} mở phiên`, () => as(who, 'POST', '/sessions', {}), err, code);
      await denied(`${who ?? 'anon'} dừng phiên`, () => as(who, 'POST', `/sessions/${sessionId}/stop`, {}), err, code);
      await denied(`${who ?? 'anon'} đóng phiên`, () => as(who, 'POST', `/sessions/${sessionId}/close`, {}), err, code);
      assert.deepEqual(await sessionRow(), before, `${who ?? 'anon'}: phiên không đổi`);
    }
    // Đối chứng: STAFF dừng rồi đóng được; sau đó đại diện vẫn không mở được phiên mới, STAFF mở được.
    assert.equal((await as('staff_01', 'POST', `/sessions/${sessionId}/stop`, {})).body.data.status, 'STOPPED');
    for (const who of ['rep_a', 'rep_b']) {
      await denied(`${who} đóng phiên đã dừng`, () => as(who, 'POST', `/sessions/${sessionId}/close`, {}), 403, 'FORBIDDEN');
    }
    assert.equal((await sessionRow()).status, 'STOPPED', 'phiên vẫn STOPPED sau các lần đóng trái quyền');
    assert.equal((await as('staff_01', 'POST', `/sessions/${sessionId}/close`, {})).body.data.status, 'CLOSED');
    const sessionsAfterClose = (await sessionRow()).sessions;
    for (const who of [null, 'rep_a', 'rep_b', 'rep_c']) {
      await denied(`${who ?? 'anon'} mở phiên mới khi chưa có phiên`, () => as(who, 'POST', '/sessions', {}), who ? 403 : 401, who ? 'FORBIDDEN' : 'UNAUTHENTICATED');
    }
    assert.equal((await sessionRow()).sessions, sessionsAfterClose, 'không có phiên mới do người không có quyền');
    assert.equal((await as('staff_01', 'POST', '/sessions', {})).status, 201, 'STAFF mở được phiên mới');
  });
});
