import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import os from 'node:os';

const { chromium } = createRequire(import.meta.url)('playwright');
const { Client } = createRequire(new URL('../../server/package.json', import.meta.url))('pg');
const baseURL = process.env.MEDIQUEUE_E2E_URL;
const connectionString = process.env.DATABASE_URL;
const local = url => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
assert(local(baseURL) && local(connectionString) && new URL(connectionString).pathname.endsWith('_load'),
  'Use an isolated local *_load DB and local preview pointing to that DB.');
const db = new Client({ connectionString });
await db.connect();
let browser;
try {
  const { rows: [info] } = await db.query(`SELECT current_setting('server_version') AS pg,
    current_setting('track_commit_timestamp') AS track, count(*) AS sessions FROM queue_sessions`);
  assert.equal(info.track, 'on');
  assert.equal(info.sessions, '0');
  browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  async function post(actor, path, data) {
    const r = await actor.post('/api/v1' + path, { data, maxRedirects: 0, timeout: 10000 });
    assert(r.ok(), path + ' HTTP ' + r.status());
    return (await r.json()).data;
  }
  async function login(username) {
    const { request } = await browser.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
    await post(request, '/auth/login', { username, password: 'Demo@12345' });
    return request;
  }
  const staff = await login('staff_01');
  const rep = await login('rep_a');
  await post(staff, '/sessions', {});
  const sessionId = (await (await staff.get('/api/v1/sessions/current')).json()).data.sessionId;
  assert((await db.query('SELECT 1 FROM queue_sessions WHERE session_id=$1', [sessionId])).rowCount);
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(baseURL + '/board');
  await page.getByText('Chưa có số được gọi', { exact: true }).waitFor();

  const samples = [], changes = [];
  const started = new Date().toISOString();
  const start = performance.now();
  const elapsed = () => Math.round((performance.now() - start) * 100) / 100;
  const until = ms => sleep(Math.max(0, ms - elapsed()));
  async function reader(id) {
    for (let round = 0; round < 100; round++) {
      await until(round * 3000);
      const at = elapsed();
      let error = null;
      try {
        const r = await fetch(baseURL + '/api/v1/public/board', {
          signal: AbortSignal.timeout(2900), redirect: 'error',
        });
        if (r.status !== 200) throw new Error('HTTP ' + r.status);
        const { data } = await r.json();
        if (!Array.isArray(data?.waitingNumbers) || !data.updatedAt) throw new Error('payload');
      } catch (e) { error = e.name === 'Error' ? e.message : e.name; }
      samples.push([id, round, at, +(elapsed() - at).toFixed(2), error]);
    }
  }
  async function observe(number, status, locator) {
    await locator.waitFor();
    const observed = Date.now();
    const { rows: [row] } = await db.query(`SELECT status,
      extract(epoch FROM pg_xact_commit_timestamp(xmin))*1000 AS committed
      FROM tickets WHERE session_id=$1 AND number=$2`, [sessionId, number]);
    assert.equal(row.status, status);
    assert(row.committed);
    const ms = Math.round(observed - Number(row.committed));
    assert(ms >= 0);
    changes.push({ number, status, observed, committed: Number(row.committed), ms });
  }
  async function writer() {
    for (let n = 1; n <= 2; n++) {
      const offset = (n - 1) * 140000;
      await until(offset + 10000);
      const patientId = '10000000-0000-4000-8000-00000000000' + n;
      const { ticket } = await post(rep, '/tickets', { sessionId, patientId, requestId: randomUUID() });
      const label = String(n).padStart(3, '0');
      await observe(n, 'WAITING', page.getByRole('listitem').getByText(label, { exact: true }).or(
        page.getByRole('listitem').filter({ hasText: label })).first());
      await until(offset + 45500);
      await post(staff, '/queue/call-next', { sessionId });
      await observe(n, 'CALLED', page.locator('.public-board__number').filter({ hasText: label }));
      await until(offset + 81000);
      await post(staff, '/queue/tickets/' + ticket.ticketId + '/start');
      await observe(n, 'REGISTERING', page.getByRole('heading', { name: 'Đang đăng ký tại quầy' }));
      await until(offset + 116500);
      await post(staff, '/queue/tickets/' + ticket.ticketId + '/complete');
      await observe(n, 'COMPLETED', page.getByText('Chưa có số được gọi', { exact: true }));
    }
  }
  await Promise.all([...Array.from({ length: 50 }, (_, i) => reader(i)), writer(), until(300000)]);
  const times = samples.filter(s => !s[4]).map(s => s[3]).sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * .95) - 1] ?? null;
  const errors = samples.length - times.length;
  const maxUI = Math.max(...changes.map(c => c.ms));
  console.log(JSON.stringify({
    sha: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    started, duration: elapsed(), node: process.version, pg: info.pg, browser: browser.version(),
    os: os.platform() + ' ' + os.release(), cpu: os.cpus()[0].model, cores: os.cpus().length,
    ramGiB: Math.round(os.totalmem() / 2 ** 30), p95, errors, maxUI, changes, samples,
  }));
  if (errors || p95 > 2000 || maxUI > 5000 || samples.some(s => s[2] >= 300000)) process.exitCode = 1;
} finally {
  await browser?.close();
  await db.end();
}
