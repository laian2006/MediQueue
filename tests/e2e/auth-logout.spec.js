import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

// WBS 2.5, phía giao diện: đăng xuất và chuyển tài khoản rep_a -> rep_b trên cùng trình duyệt,
// kể cả khi tab cũ KHÔNG tải lại (UI-06) và màn hình quầy (UI-07).
// Cần app chạy với PostgreSQL thử mới đã migrate/seed (xem tests/README.md). UI-06/UI-07 tự mở phiên
// đăng ký bằng staff_01 nên CSDL không được có phiên đang chạy.
const baseURL = process.env.MEDIQUEUE_E2E_URL;
const password = 'Demo@12345';
const api = '/api/v1';
const COOKIE = 'mediqueue.sid';
const shared = '10000000-0000-4000-8000-000000000001'; // P001
const privateA = '10000000-0000-4000-8000-000000000002'; // P002 (rep_a)
const privateB = '10000000-0000-4000-8000-000000000003'; // P003 (rep_b)

test('2.5: đăng xuất và chuyển tài khoản trên giao diện thật', { timeout: 180_000 }, async (t) => {
  assert.ok(baseURL, 'Đặt MEDIQUEUE_E2E_URL trỏ đến app với PostgreSQL thử mới chạy seed.');
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());

  const headers = { Origin: new URL(baseURL).origin };
  const context = await browser.newContext({ baseURL, extraHTTPHeaders: headers, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  // Làm nóng Vite dev server: lần tải đầu (nhất là ngay sau npm ci) có thể tối ưu phụ thuộc và tải lại
  // trang, làm ca đầu tiên quá thời gian chờ.
  await page.goto('/login', { waitUntil: 'networkidle', timeout: 60_000 });
  const profile = (target) => target.getByLabel('Hồ sơ người bệnh', { exact: true });
  const options = (target) => profile(target).locator('option').evaluateAll((list) => list.map(({ value }) => value));
  const sessionCookie = async () => (await context.cookies()).find(({ name }) => name === COOKIE);

  async function signIn(target, username) {
    await target.goto('/login');
    await target.getByLabel('Tên đăng nhập').fill(username);
    await target.getByLabel('Mật khẩu').fill(password);
    await target.getByRole('button', { name: 'Đăng nhập' }).click();
    await target.waitForURL('**/patient');
    await profile(target).waitFor();
  }
  const logoutButton = (target) => target.getByRole('button', { name: 'Đăng xuất', exact: true });

  let oldCookie;
  await t.test('UI-01 nút đăng xuất chỉ hiện ở khu vực cần đăng nhập', async () => {
    await page.goto('/login');
    assert.equal(await logoutButton(page).count(), 0, 'không hiện ở /login');
    await page.goto('/board');
    assert.equal(await logoutButton(page).count(), 0, 'không hiện ở bảng công khai');
    await signIn(page, 'rep_a');
    await logoutButton(page).waitFor();
  });

  await t.test('UI-02 đăng xuất: về /login, cookie bị xóa, cookie cũ bị từ chối 401', async () => {
    assert.deepEqual(await options(page), ['', shared, privateA]);
    oldCookie = await sessionCookie();
    assert.ok(oldCookie, 'có cookie phiên trước khi đăng xuất');
    await logoutButton(page).click();
    await page.waitForURL('**/login');
    assert.equal(await sessionCookie(), undefined, 'cookie phiên đã bị xóa');
    const replay = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
    try {
      await replay.addCookies([{ ...oldCookie }]);
      assert.equal((await replay.request.get(`${api}/auth/me`)).status(), 401);
      assert.equal((await replay.request.get(`${api}/patients`)).status(), 401);
    } finally {
      await replay.close();
    }
  });

  await t.test('UI-03 chuyển sang rep_b: không còn hồ sơ P002 của rep_a', async () => {
    await signIn(page, 'rep_b');
    assert.deepEqual(await options(page), ['', shared, privateB]);
    assert.equal(await page.getByText('Người bệnh mô phỏng 02').count(), 0);
    const me = await (await context.request.get(`${api}/auth/me`)).json();
    assert.equal(me.data.displayName, 'Người đại diện B');
  });

  await t.test('UI-04 tab cũ không tải lại: đăng xuất ở tab khác thì tab cũ tự về /login, không hiện dữ liệu cũ', async () => {
    const stale = await context.newPage();
    stale.setDefaultTimeout(8000);
    await stale.goto('/patient');
    await profile(stale).waitFor();
    await logoutButton(page).click();
    await page.waitForURL('**/login');
    await stale.waitForURL('**/login'); // không gọi stale.reload()
    await stale.getByRole('status').filter({ hasText: 'Tài khoản đã thay đổi' }).waitFor();
    assert.equal(await profile(stale).count(), 0, 'không còn danh sách hồ sơ');
    await stale.close();
  });

  await t.test('UI-05 mất mạng khi đăng xuất: không báo đã đăng xuất, thử lại được', async () => {
    await signIn(page, 'rep_a');
    await context.setOffline(true);
    await logoutButton(page).click();
    await page.getByRole('alert').filter({ hasText: 'Chưa đăng xuất' }).waitFor();
    assert.match(new URL(page.url()).pathname, /\/patient$/, 'vẫn ở màn hình cũ');
    assert.ok(await sessionCookie(), 'phiên vẫn còn vì máy chủ chưa xác nhận');
    await context.setOffline(false);
    await logoutButton(page).click();
    await page.waitForURL('**/login');
    assert.equal(await sessionCookie(), undefined);
  });

  const staffContext = await browser.newContext({ baseURL, extraHTTPHeaders: headers, viewport: { width: 1280, height: 900 } });
  t.after(() => staffContext.close());
  const card = page.locator('.patient-ticket');
  let sessionId;

  await t.test('UI-06 hai tab không tải lại: tab cũ đang mở P002 và phiếu của rep_a bị xóa khi tab kia đổi sang rep_b', async () => {
    const opener = await browser.newContext({ baseURL, extraHTTPHeaders: headers });
    try {
      assert.equal((await opener.request.post(`${api}/auth/login`, { data: { username: 'staff_01', password } })).status(), 200);
      const opened = await opener.request.post(`${api}/sessions`, { data: {} });
      assert.equal(opened.status(), 201, 'Cần CSDL thử mới, không có phiên đăng ký đang chạy.');
      sessionId = (await opened.json()).data.sessionId;
    } finally {
      await opener.close();
    }

    // Tab A: rep_a chọn hồ sơ riêng P002 và lấy số thật.
    await signIn(page, 'rep_a');
    await profile(page).selectOption(privateA);
    await page.getByRole('button', { name: 'Lấy số đăng ký', exact: true }).click();
    await page.getByLabel('Số thứ tự 1', { exact: true }).waitFor();
    await card.waitFor();

    // Tab B cùng trình duyệt: đăng xuất rồi đăng nhập rep_b.
    const tabB = await context.newPage();
    tabB.setDefaultTimeout(8000);
    await tabB.goto('/patient');
    await profile(tabB).waitFor();
    await logoutButton(tabB).click();
    await tabB.waitForURL('**/login');
    await signIn(tabB, 'rep_b');
    const me = await (await context.request.get(`${api}/auth/me`)).json();
    assert.equal(me.data.displayName, 'Người đại diện B', 'phiên trình duyệt đã là rep_b');

    // Tab A KHÔNG gọi reload: dữ liệu rep_a phải biến mất và có thông báo.
    await page.waitForURL('**/login');
    await page.getByRole('status').filter({ hasText: 'Tài khoản đã thay đổi' }).waitFor();
    assert.equal(await card.count(), 0, 'không còn phiếu cũ');
    assert.equal(await profile(page).count(), 0, 'không còn danh sách hồ sơ cũ');
    assert.equal(await page.getByText('Người bệnh mô phỏng 02').count(), 0, 'không còn tên người bệnh của rep_a');
    await tabB.close();
  });

  await t.test('UI-07 màn hình quầy: đăng xuất gỡ màn hình, dừng polling; rep_b không gọi được API quầy', async () => {
    const staffPage = await staffContext.newPage();
    staffPage.setDefaultTimeout(8000);
    await staffPage.goto('/login');
    await staffPage.getByLabel('Tên đăng nhập').fill('staff_01');
    await staffPage.getByLabel('Mật khẩu').fill(password);
    const firstPoll = staffPage.waitForResponse((r) => r.url().includes('/queue/waiting'));
    await staffPage.getByRole('button', { name: 'Đăng nhập' }).click();
    await staffPage.waitForURL('**/staff');
    await firstPoll;

    const calls = [];
    staffPage.on('request', (request) => {
      const url = request.url();
      if (url.includes(`${api}/`) && !url.includes('/auth/')) calls.push(url);
    });
    await logoutButton(staffPage).click();
    await staffPage.waitForURL('**/login');
    const afterLogout = calls.length;
    await staffPage.waitForTimeout(3600); // dài hơn một chu kỳ polling 3 giây
    assert.equal(calls.length, afterLogout, 'không còn polling quầy sau khi đăng xuất');
    assert.equal(await staffPage.locator('.staff-queue').count(), 0, 'màn hình quầy đã bị gỡ');

    await staffPage.getByLabel('Tên đăng nhập').fill('rep_b');
    await staffPage.getByLabel('Mật khẩu').fill(password);
    await staffPage.getByRole('button', { name: 'Đăng nhập' }).click();
    await staffPage.waitForURL('**/patient');
    const denied = await staffContext.request.get(`${api}/queue/waiting?sessionId=${sessionId}`);
    assert.equal(denied.status(), 403, 'rep_b không được gọi API quầy');
  });
});
