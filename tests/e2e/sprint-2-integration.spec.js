import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import test from 'node:test';

async function login(page, username, destination) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập', { exact: true }).fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo@12345');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL(destination);
}

test('2.20: mở phiên, lấy hai phiếu và hoàn tất phiếu đầu qua UI', { timeout: 90_000 }, async (t) => {
  const baseURL = process.env.MEDIQUEUE_E2E_URL;
  assert.ok(baseURL, 'Đặt MEDIQUEUE_E2E_URL cho app chạy trên DB mới đã migrate và seed.');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
  t.after(() => browser.close());
  t.diagnostic(`Chromium ${browser.version()}`);

  const staff = await browser.newContext({ baseURL });
  const representative = await browser.newContext({ baseURL });
  const anonymous = await browser.newContext({ baseURL });
  const staffPage = await staff.newPage();
  const patientPage = await representative.newPage();
  const boardPage = await anonymous.newPage();
  for (const page of [staffPage, patientPage, boardPage]) page.setDefaultTimeout(12_000);

  const waiting = boardPage.getByRole('list', { name: 'Số thứ tự đang chờ' }).getByRole('listitem');
  const emptyCurrent = boardPage.getByText('Chưa có số được gọi', { exact: true });
  const shots = process.env.MEDIQUEUE_E2E_SHOTS;
  async function checkBoard(stage, currentTicket, waitingNumbers) {
    const response = await anonymous.request.get('/api/v1/public/board');
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['set-cookie'], undefined);
    const payload = await response.json();
    const { updatedAt } = payload.data;
    assert.ok(Number.isFinite(Date.parse(updatedAt)));
    assert.deepEqual(payload, { data: { currentTicket, waitingNumbers, updatedAt } });
    assert.deepEqual((await waiting.allTextContents()).map(Number), waitingNumbers);
    t.diagnostic(`${stage}: ${JSON.stringify(payload.data)}`);
    if (shots) await boardPage.screenshot({ path: join(shots, `${stage}.png`) });
  }

  await boardPage.goto('/board');
  await emptyCurrent.waitFor();
  await checkBoard('01-initial', null, []);

  await login(staffPage, 'staff_01', '**/staff');
  await staffPage.getByRole('button', { name: 'Mở phiên', exact: true }).click();
  await staffPage.getByText('Đã mở phiên đăng ký.').waitFor();
  t.diagnostic('Nhân viên mở phiên qua /staff.');

  await login(patientPage, 'rep_a', '**/patient');
  const profile = patientPage.getByLabel('Hồ sơ người bệnh', { exact: true });
  const issue = patientPage.getByRole('button', { name: 'Lấy số đăng ký', exact: true });
  for (const number of [1, 2]) {
    await profile.selectOption({ index: number });
    const issued = patientPage.waitForResponse((response) =>
      response.url().endsWith('/tickets') && response.request().method() === 'POST');
    await issue.click();
    assert.equal((await issued).status(), 201);
    await patientPage.getByLabel(`Số thứ tự ${number}`, { exact: true }).waitFor();
    t.diagnostic(`Đại diện lấy phiếu ${number} qua /patient (201).`);
  }
  await waiting.getByText('002', { exact: true }).waitFor();
  await emptyCurrent.waitFor();
  await checkBoard('02-two-waiting', null, [1, 2]);

  await staffPage.getByRole('button', { name: 'Gọi số tiếp theo' }).click();
  await boardPage.getByRole('region', { name: 'Số đang được gọi' })
    .getByText('001', { exact: true }).waitFor();
  await checkBoard('03-called', { number: 1, status: 'CALLED' }, [2]);

  await staffPage.getByRole('button', { name: 'Bắt đầu tiếp nhận', exact: true }).click();
  await boardPage.getByRole('region', { name: 'Đang đăng ký tại quầy' })
    .getByText('001', { exact: true }).waitFor();
  await checkBoard('04-registering', { number: 1, status: 'REGISTERING' }, [2]);

  await staffPage.getByRole('button', { name: 'Hoàn tất đăng ký', exact: true }).click();
  await emptyCurrent.waitFor();
  await checkBoard('05-completed', null, [2]);
  assert.deepEqual(await anonymous.cookies(), []);
});
