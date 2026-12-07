import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const baseURL = process.env.MEDIQUEUE_E2E_URL;
const api = '/api/v1';

test('3.2: stalled session requests recover without reloading the application', { timeout: 90_000 }, async t => {
  assert.ok(baseURL, 'Use a fresh migrated/seeded app database.');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());
  const contexts = [];
  t.after(() => Promise.all(contexts.map(context => context.close())));
  async function staffPage() {
    const context = await browser.newContext({ baseURL, extraHTTPHeaders: { Origin: new URL(baseURL).origin } });
    contexts.push(context);
    assert.equal((await context.request.post(`${api}/auth/login`, {
      data: { username: 'staff_01', password: 'Demo@12345' },
    })).status(), 200);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto('/login', { waitUntil: 'networkidle', timeout: 60000 });
    return { context, page, panel: page.getByRole('region', { name: 'Phiên đăng ký', exact: true }) };
  }
  async function release(routes) {
    await Promise.all(routes.map(route => route.abort().catch(() => {})));
  }

  await t.test('a stalled staff identity read releases the panel and can be retried', async () => {
    const { page, panel } = await staffPage();
    const held = [];
    await page.route('**/api/v1/auth/me', route => { held.push(route); });
    try {
      await page.goto('/staff');
      await panel.waitFor();
      await panel.getByText('Không tải được phiên hiện tại. Vui lòng thử lại.', { exact: true })
        .waitFor({ timeout: 14000 });
      assert.equal(await panel.getByRole('button', { name: 'Tải lại phiên', exact: true }).isEnabled(), true);
      assert.ok(held.length > 0, 'the test actually held a real request');
    } finally {
      await page.unroute('**/api/v1/auth/me');
      await release(held);
    }
    await panel.getByRole('button', { name: 'Tải lại phiên', exact: true }).click();
    await panel.getByRole('button', { name: 'Mở phiên', exact: true }).waitFor();
    await page.close();
  });

  await t.test('a stalled stop has no fake success, reconciles with a fresh read, then permits a deliberate retry', async () => {
    const { context, page, panel } = await staffPage();
    await page.goto('/staff');
    await panel.getByRole('button', { name: 'Mở phiên', exact: true }).click();
    await panel.getByText('Đang nhận số', { exact: true }).waitFor();
    const session = (await (await context.request.get(`${api}/sessions/current`)).json()).data;
    const held = [];
    await page.route('**/api/v1/sessions/*/stop', route => { held.push(route); });
    try {
      await panel.getByRole('button', { name: 'Ngừng cấp số', exact: true }).click();
      await panel.getByText('Chưa nhận được xác nhận thao tác. Đã tải lại trạng thái phiên từ máy chủ.', { exact: true })
        .waitFor({ timeout: 14000 });
      assert.equal(await panel.getByRole('button', { name: 'Ngừng cấp số', exact: true }).isEnabled(), true);
      assert.equal(held.length, 1, 'no automatic retry of a write');
      assert.equal(await panel.getByText('Đã ngừng cấp số mới. Tiếp tục xử lý các phiếu còn lại.', { exact: true }).count(), 0);
      const current = (await (await context.request.get(`${api}/sessions/current`)).json()).data;
      assert.equal(current.sessionId, session.sessionId);
      assert.equal(current.status, 'OPEN', 'the held write never reached the server');
    } finally {
      await page.unroute('**/api/v1/sessions/*/stop');
      await release(held);
    }
    await panel.getByRole('button', { name: 'Ngừng cấp số', exact: true }).click();
    await panel.getByRole('button', { name: 'Đóng phiên', exact: true }).click();
    await panel.getByRole('button', { name: 'Mở phiên', exact: true }).waitFor();
    assert.equal((await (await context.request.get(`${api}/sessions/current`)).json()).data, null);
  });
});
