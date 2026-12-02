import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

// WBS 2.5, phía giao diện: đăng xuất và chuyển tài khoản rep_a -> rep_b trên cùng trình duyệt.
// Cần app chạy với PostgreSQL thử mới đã migrate/seed (xem tests/README.md). Không cần mở phiên.
const baseURL = process.env.MEDIQUEUE_E2E_URL;
const password = 'Demo@12345';
const api = '/api/v1';
const COOKIE = 'mediqueue.sid';
const shared = '10000000-0000-4000-8000-000000000001'; // P001
const privateA = '10000000-0000-4000-8000-000000000002'; // P002 (rep_a)
const privateB = '10000000-0000-4000-8000-000000000003'; // P003 (rep_b)

test('2.5: đăng xuất và chuyển tài khoản trên giao diện thật', { timeout: 90_000 }, async (t) => {
  assert.ok(baseURL, 'Đặt MEDIQUEUE_E2E_URL trỏ đến app với PostgreSQL thử mới chạy seed.');
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());

  const headers = { Origin: new URL(baseURL).origin };
  const context = await browser.newContext({ baseURL, extraHTTPHeaders: headers, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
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

  await t.test('UI-04 tab cũ sau khi đăng xuất ở tab khác: báo cần đăng nhập, không hiện dữ liệu cũ', async () => {
    const stale = await context.newPage();
    stale.setDefaultTimeout(8000);
    await stale.goto('/patient');
    await profile(stale).waitFor();
    await logoutButton(page).click();
    await page.waitForURL('**/login');
    await stale.reload();
    await stale.getByRole('alert').getByRole('link', { name: 'Đăng nhập' }).waitFor();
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
});
