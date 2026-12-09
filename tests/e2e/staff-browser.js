import { createRequire } from 'node:module';

// Cùng ca thử, cùng API/DB; chọn trình duyệt bằng biến môi trường, không đổi app.
export async function launchStaffBrowser() {
  const require = createRequire(import.meta.url);
  const { chromium, firefox, webkit } = require('playwright');
  const name = process.env.MEDIQUEUE_E2E_BROWSER ?? 'chromium';
  if (['chrome', 'msedge'].includes(name)) return chromium.launch({ channel: name });
  const engine = { chromium, firefox, webkit }[name];
  if (!engine) throw new Error(`Unsupported MEDIQUEUE_E2E_BROWSER: ${name}`);
  return engine.launch({ executablePath: process.env.MEDIQUEUE_E2E_CHROMIUM });
}
