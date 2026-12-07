import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const baseURL = process.env.MEDIQUEUE_E2E_URL;
const databaseURL = process.env.MEDIQUEUE_E2E_DATABASE_URL;
const password = 'Demo@12345';
const api = '/api/v1';
const sharedPatient = '10000000-0000-4000-8000-000000000001';
const privatePatient = '10000000-0000-4000-8000-000000000002';

test('2.14: hủy, cập nhật vị trí, mất mạng và xung đột với lượt gọi', { timeout: 150_000 }, async (t) => {
  assert.ok(baseURL && databaseURL, 'Cần app và PostgreSQL thử mới chạy seed, chưa mở phiên.');
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const requireServer = createRequire(new URL('../../server/package.json', import.meta.url));
  const { Pool } = requireServer('pg');
  const db = new Pool({ connectionString: databaseURL });
  t.after(() => db.end());
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());
  const headers = { Origin: new URL(baseURL).origin };
  const staff = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 800 }, extraHTTPHeaders: headers });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const screenshot = async (name) => {
    if (process.env.MEDIQUEUE_E2E_SHOTS) {
      await page.screenshot({ path: `${process.env.MEDIQUEUE_E2E_SHOTS}/${name}.png`, fullPage: true });
    }
  };

  const signIn = (actor, username) => actor.request.post(`${api}/auth/login`, { data: { username, password } });
  assert.equal((await signIn(staff, 'staff_01')).status(), 200);
  const opened = await staff.request.post(`${api}/sessions`, { data: {} });
  assert.equal(opened.status(), 201, 'Test cần DB thử mới, chưa có phiên đang chạy.');
  const { data: { sessionId } } = await opened.json();
  assert.equal((await signIn(context, 'rep_a')).status(), 200);

  const issue = (patientId) => context.request.post(`${api}/tickets`, { data: { patientId, sessionId, requestId: randomUUID() } });
  const first = await issue(privatePatient);
  assert.equal(first.status(), 201);
  const second = await issue(sharedPatient);
  assert.equal(second.status(), 201);
  const { data: { ticket: tracked } } = await second.json();

  await page.goto('/patient');
  const profile = page.getByLabel('Hồ sơ người bệnh', { exact: true });
  const card = page.locator('.patient-ticket');
  const cancelButton = page.getByRole('button', { name: 'Hủy phiếu', exact: true });
  await profile.selectOption(sharedPatient);
  await page.getByLabel('Số thứ tự 2', { exact: true }).waitFor();
  assert.equal(await card.locator('dd').last().textContent(), '1');

  // Another browser cancels the ticket in front through the real API.
  const other = await context.newPage();
  await other.goto('/patient');
  await other.getByLabel('Hồ sơ người bệnh', { exact: true }).selectOption(privatePatient);
  const firstCancelled = other.waitForResponse((res) => res.url().endsWith('/cancel'));
  await other.getByRole('button', { name: 'Hủy phiếu', exact: true }).click();
  assert.equal((await firstCancelled).status(), 200);
  await other.getByText('Đã hủy', { exact: true }).waitFor();
  await other.getByRole('button', { name: 'Lấy số đăng ký', exact: true }).waitFor();
  assert.equal(await other.getByRole('button', { name: 'Lấy số đăng ký', exact: true }).isEnabled(), true);
  await other.close();
  await page.getByText('Không còn phiếu đang chờ phía trước.', { exact: false }).waitFor();
  assert.equal(await card.locator('dd').last().textContent(), '0');

  await context.setOffline(true);
  await page.getByText('Chưa kết nối được để cập nhật. Dữ liệu từ', { exact: false }).waitFor();
  assert.equal(await cancelButton.isDisabled(), true);
  await page.getByLabel('Số thứ tự 2', { exact: true }).waitFor();
  await screenshot('patient-offline-mobile');
  await context.setOffline(false);
  await page.getByText('Chưa kết nối được để cập nhật. Dữ liệu từ', { exact: false }).waitFor({ state: 'hidden' });

  // STOPPED forbids new issuance, but a waiting ticket can still be cancelled.
  assert.equal((await issue(privatePatient)).status(), 201);
  assert.equal((await staff.request.post(`${api}/sessions/${sessionId}/stop`)).status(), 200);
  const stopped = await context.newPage();
  await stopped.goto('/patient');
  await stopped.getByLabel('Hồ sơ người bệnh', { exact: true }).selectOption(privatePatient);
  await stopped.getByText('Đã ngừng nhận số mới', { exact: true }).waitFor();
  const stoppedCancel = stopped.waitForResponse((res) => res.url().endsWith('/cancel'));
  await stopped.getByRole('button', { name: 'Hủy phiếu', exact: true }).click();
  assert.equal((await stoppedCancel).status(), 200);
  await stopped.getByText('Đã hủy', { exact: true }).waitFor();
  assert.equal(await stopped.getByRole('button', { name: 'Lấy số đăng ký', exact: true }).isDisabled(), true);
  await stopped.close();

  let called;
  await page.route('**/api/v1/tickets/*/cancel', async (route) => {
    // Race against the real staff API; never manufacture a ticket state in SQL.
    const response = await staff.request.post(`${api}/queue/call-next`, { data: { sessionId } });
    assert.equal(response.status(), 200);
    called = (await response.json()).data;
    assert.equal(called.ticketId, tracked.ticketId);
    await route.continue();
  });
  const conflict = page.waitForResponse((res) => res.url().endsWith('/cancel'));
  await cancelButton.click();
  assert.equal((await conflict).status(), 409);
  await card.getByText('Đã được gọi', { exact: true }).waitFor();
  assert.equal(await cancelButton.count(), 0);
  assert.equal(await card.getByText('Đã hủy', { exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await screenshot('patient-called-conflict-mobile');
  await page.unrouteAll({ behavior: 'wait' });

  // The default T=60 seconds is observed in real time, with no timestamp update.
  const absentURL = `${api}/queue/tickets/${tracked.ticketId}/no-show`;
  const early = await staff.request.post(absentURL);
  assert.equal(early.status(), 409);
  assert.equal((await early.json()).error.code, 'NO_SHOW_TOO_EARLY');
  await page.waitForTimeout(Math.max(0, new Date(called.lastCalledAt).getTime() + 60_100 - Date.now()));
  assert.equal((await staff.request.post(absentURL)).status(), 200);
  await card.getByText('Đã ghi nhận vắng', { exact: true }).waitFor();
  assert.equal(await cancelButton.count(), 0);
  await screenshot('patient-no-show-mobile');
  const events = await db.query('SELECT action FROM ticket_events WHERE ticket_id = $1 ORDER BY occurred_at, event_id', [tracked.ticketId]);
  assert.deepEqual(events.rows.map(({ action }) => action), ['ISSUED', 'CALLED', 'NO_SHOW']);

  await profile.selectOption(privatePatient);
  await page.getByText('Hồ sơ này chưa có phiếu hoạt động trong phiên.').waitFor();
  assert.equal(await card.count(), 0);

  // Logout in another tab invalidates the cookie. Polling must clear protected UI.
  await profile.selectOption(sharedPatient);
  assert.equal((await context.request.post(`${api}/auth/logout`)).status(), 200);
  await page.getByText('Bạn cần đăng nhập để xem hồ sơ và phiếu đăng ký.', { exact: true }).waitFor();
  assert.equal(await card.count(), 0);
  assert.equal(await profile.count(), 0);

  await page.goto('/patient-demo');
  await profile.selectOption(sharedPatient);
  await page.getByLabel('Số thứ tự 12', { exact: true }).waitFor();
  assert.equal(await cancelButton.count(), 0);
});
