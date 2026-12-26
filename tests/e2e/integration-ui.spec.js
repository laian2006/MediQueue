import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const baseURL = process.env.MEDIQUEUE_E2E_URL;

function luminance(rgb) {
  const [r, g, b] = rgb.match(/\d+/g).map(Number).map(n => n / 255)
    .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function measure(t, control, property) {
  const [color, background] = await control.evaluate((el, key) => {
    let parent = el.parentElement;
    while (parent && getComputedStyle(parent).backgroundColor === 'rgba(0, 0, 0, 0)') {
      parent = parent.parentElement;
    }
    return [getComputedStyle(el)[key], getComputedStyle(parent).backgroundColor];
  }, property);
  const [low, high] = [color, background].map(luminance).sort((a, b) => a - b);
  const ratio = (high + 0.05) / (low + 0.05);
  t.diagnostic([property, color, background, ratio.toFixed(3)].join(' / '));
  return ratio;
}

test('3.20: năm màn hình, bàn phím, viền và phục hồi board', { timeout: 90000 }, async t => {
  assert(baseURL);
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());
  t.diagnostic(browser.version());
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(8000);
  await t.test('Tab đến đăng nhập trên trang chủ, Enter mở form', async t => {
    await page.goto('/');
    await page.getByText(/Cơ sở dữ liệu đã kết nối/).waitFor();
    const link = page.locator('nav a[href="/login"]');
    for (let i = 0; i < 8 && !await link.evaluate(el => el.matches(':focus-visible')); i++) {
      await page.keyboard.press('Tab');
    }
    assert(await link.evaluate(el => el.matches(':focus-visible')));
    assert(await measure(t, link, 'borderTopColor') >= 3);
    assert(await measure(t, link, 'outlineColor') >= 3);
    await page.keyboard.press('Enter');
    await page.waitForURL('**/login');
  });
  await t.test('login thường, focus và lỗi khi gửi form trống', async t => {
    await page.goto('/login');
    const input = page.locator('#login-username');
    await input.waitFor();
    const normal = await measure(t, input, 'borderTopColor');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert(await input.evaluate(el => el.matches(':focus-visible')));
    assert(await measure(t, input, 'outlineColor') >= 3);
    await page.keyboard.press('Enter');
    await page.getByRole('alert').waitFor();
    assert(await measure(t, input, 'borderTopColor') >= 3);
    assert(normal >= 3, 'Viền thường của input login dưới 3:1');
  });
  await t.test('board giữ dữ liệu khi mất mạng và thử lại', async () => {
    await page.goto('/board');
    await page.getByText('Tự cập nhật').waitFor();
    await page.route('**/api/v1/public/board', route => route.abort());
    await page.getByText('Dữ liệu lần cuối').waitFor();
    await page.getByText('Chưa có số được gọi', { exact: true }).waitFor();
    await page.unroute('**/api/v1/public/board');
    await page.getByRole('button', { name: 'Thử lại' }).click();
    await page.getByText('Tự cập nhật').waitFor();
  });
  for (const [path, selector, username] of [
    ['/', '.app-connection-status--ready'], ['/login', '#login-username'],
    ['/board', '.public-board__grid'], ['/staff', '.session-badge', 'staff_01'],
    ['/patient', 'select', 'rep_a'],
  ]) {
    await t.test('Không tràn ngang ' + path, async t => {
      const context = await browser.newContext({ baseURL, extraHTTPHeaders: { Origin: baseURL } });
      t.after(() => context.close());
      if (username) {
        const r = await context.request.post('/api/v1/auth/login', { data: { username, password: 'Demo@12345' } });
        assert.equal(r.status(), 200);
      }
      const view = await context.newPage();
      await view.goto(path);
      await view.locator(selector).first().waitFor({ timeout: 8000 });
      for (const width of [1280, 640, 390, 320]) {
        await view.setViewportSize({ width, height: 800 });
        const actual = await view.evaluate(() => document.documentElement.scrollWidth);
        t.diagnostic(width + ' => ' + actual);
        assert.equal(actual, width);
      }
    });
  }
});
