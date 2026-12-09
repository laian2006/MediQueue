import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';

const baseURL = process.env.MEDIQUEUE_E2E_URL;
const api = '/api/v1';
const password = 'Demo@12345';
const shared = '10000000-0000-4000-8000-000000000001';
const privateA = '10000000-0000-4000-8000-000000000002';
const privateB = '10000000-0000-4000-8000-000000000003';

test('3.13: hồ sơ, lỗi và phản hồi muộn không vượt qua lần đổi hồ sơ/tài khoản', { timeout: 90_000 }, async (t) => {
  assert.ok(baseURL, 'Cần app/API và DB thử mới migrate/seed.');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  const headers = { Origin: new URL(baseURL).origin };
  const context = await browser.newContext({ baseURL, extraHTTPHeaders: headers, viewport: { width: 390, height: 900 } });
  const staff = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
  t.after(async () => { await context.close(); await staff.close(); await browser.close(); });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const profile = page.getByLabel('Hồ sơ người bệnh', { exact: true });
  const card = page.locator('.patient-ticket');
  const shot = async (name) => {
    if (process.env.MEDIQUEUE_E2E_SHOTS) await page.screenshot({ path: `${process.env.MEDIQUEUE_E2E_SHOTS}/${name}.png`, fullPage: true });
  };
  async function login(target, username) {
    await target.goto('/login');
    await target.getByLabel('Tên đăng nhập').fill(username);
    await target.getByLabel('Mật khẩu').fill(password);
    await target.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await target.waitForURL('**/patient');
    await target.getByLabel('Hồ sơ người bệnh', { exact: true }).waitFor();
  }
  assert.equal((await staff.request.post(`${api}/auth/login`, { data: { username: 'staff_01', password } })).status(), 200);
  const opened = await staff.request.post(`${api}/sessions`, { data: {} });
  assert.equal(opened.status(), 201);
  const sessionId = (await opened.json()).data.sessionId;
  await login(page, 'rep_a');
  const issued = await context.request.post(`${api}/tickets`, { data: { patientId: privateA, sessionId, requestId: randomUUID() } });
  assert.equal(issued.status(), 201);
  const ticketId = (await issued.json()).data.ticket.ticketId;
  await profile.selectOption(privateA);
  await page.getByLabel('Số thứ tự 1', { exact: true }).waitFor();
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await shot(`patient-${width}`);
  }

  // Fetch the real response, but deliver it only after the user changes scope.
  async function holdPrivateRead() {
    let release;
    let received;
    const gate = new Promise((resolve) => { release = resolve; });
    const ready = new Promise((resolve) => { received = resolve; });
    let held = false;
    const handler = async (route) => {
      if (held || !route.request().url().includes(privateA)) return route.continue();
      held = true;
      const response = await route.fetch();
      received();
      await gate;
      try { await route.fulfill({ response }); } catch { /* The old view aborted its read. */ }
    };
    await page.route('**/api/v1/tickets/active?*', handler);
    return { ready, release, remove: () => page.unroute('**/api/v1/tickets/active?*', handler) };
  }

  await t.test('đổi hồ sơ bỏ qua phản hồi thật của hồ sơ cũ về trễ', async () => {
    const read = await holdPrivateRead();
    await read.ready;
    await profile.selectOption(shared);
    await page.getByText('Hồ sơ này chưa có phiếu hoạt động trong phiên.', { exact: true }).waitFor();
    read.release();
    await read.remove();
    await page.waitForTimeout(350);
    assert.equal(await profile.inputValue(), shared);
    assert.equal(await card.count(), 0);
    assert.equal(await page.getByText('Người bệnh mô phỏng 02', { exact: true }).count(), 0);
  });

  await t.test('logout liên tab xóa phiếu, lỗi, đọc muộn và dừng polling; rep_b không lấy lại P002', async () => {
    await profile.selectOption(privateA);
    await page.getByLabel('Số thứ tự 1', { exact: true }).waitFor();
    await page.route('**/tickets/*/cancel', (route) => route.abort('connectionreset'));
    await page.getByRole('button', { name: 'Hủy phiếu', exact: true }).click();
    const oldError = 'Chưa xác nhận được yêu cầu hủy.';
    await page.getByText(oldError, { exact: false }).waitFor();
    await page.getByRole('button', { name: 'Hủy phiếu', exact: true }).waitFor();
    await page.unroute('**/tickets/*/cancel');
    await shot('before-account-switch-error');

    const read = await holdPrivateRead();
    await read.ready;
    const tabB = await context.newPage();
    await tabB.goto('/patient');
    await tabB.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
    await tabB.waitForURL('**/login');
    await page.waitForURL('**/login'); // No reload in the old tab.
    read.release();
    await read.remove();
    await login(tabB, 'rep_b');
    const reads = [];
    page.on('request', (request) => {
      if (/\/api\/v1\/(patients|tickets|sessions)/.test(request.url())) reads.push(request.url());
    });
    await page.waitForTimeout(3600);
    assert.equal(reads.length, 0, 'No patient polling after unmount.');
    assert.equal(await card.count(), 0);
    assert.equal(await profile.count(), 0);
    assert.equal(await page.getByText(oldError, { exact: false }).count(), 0);
    assert.equal(await page.getByText('Người bệnh mô phỏng 02', { exact: true }).count(), 0);
    await shot('old-tab-cleared');

    await login(page, 'rep_b');
    assert.deepEqual(await profile.locator('option').evaluateAll((list) => list.map((item) => item.value)), ['', shared, privateB]);
    assert.equal(await card.count(), 0);
    assert.equal(await page.getByText(oldError, { exact: false }).count(), 0);
    assert.equal((await context.request.get(`${api}/tickets/${ticketId}`)).status(), 403);
    await shot('new-account-clean');
    await tabB.close();
  });
});
