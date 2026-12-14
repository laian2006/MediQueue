# Trung — kiểm bản ghép main ngày 14/12/2026

Baseline `fa98daf` (main ngày 13/12); application/tests không đổi trong
nhánh tài liệu `task/3.18-r3`. Lượt mới do trợ lý AI thực hiện cho Trung,
không nhận log của An/Trực/Đức Anh thành lượt này.

Windows, Node 24.24.0, PostgreSQL 18.6, Chrome 158.0.8127.109 qua Playwright.
Dependency dự án có sẵn; không chạy npm ci, backend, Edge hay tải.

| Log | Kết quả |
| --- | --- |
| client-tests.tap | 31/31 |
| client-build.txt | Build đạt |
| chrome-public-board-flow.tap | 1/1 |
| chrome-staff-flow.tap | 14/14 |
| chrome-staff-lifecycle-flow.tap | 11/11 |
| chrome-staff-conflict.tap | 11/11 |
| chrome-session-flow.tap | 9/9 |
| chrome-auth-logout.tap | 8/8 |

54/54 E2E, 0 fail/cancel/skip; đếm theo tổng Node TAP, gồm parent tests.
Mỗi suite có log migration/seed, ảnh do spec lưu và snapshot DB riêng
`chrome-*-db.json` gồm number/status/event/actor/time dữ liệu giả.
Không cộng các số này vào lượt An 54/54 ngày 13/12: phạm vi khác nhau.

## Chạy lại

Theo `tests/README.md`: cài Playwright ngoài repo, đặt NODE_PATH và đường
dẫn browser bằng MEDIQUEUE_E2E_CHROMIUM. Dùng source đúng SHA trên, tạo
một DB mới cho **mỗi** suite, không migrate DB backend test hoặc dùng DB
phát triển. Tạo SESSION_SECRET ngẫu nhiên; không lưu .env/secret vào bằng chứng.

1. Trong server: DATABASE_URL trỏ DB mới; chạy `node scripts/database.js
   migrate`, rồi `node scripts/database.js seed`. Các log *-migrate.txt và
   *-seed.txt lưu đầu ra từng bộ. NO_SHOW_TIMEOUT_SECONDS=8,
   COOKIE_SECURE=false, PORT=3006, CLIENT_ORIGIN=http://localhost:5176.
2. Chạy `node src/app/server.js` trong server. Trong client, đặt
   API_PROXY_TARGET=http://localhost:3006 và chạy
   `node node_modules/vite/bin/vite.js --host localhost --port 5176`.
3. Đặt MEDIQUEUE_E2E_URL=http://localhost:5176, MEDIQUEUE_E2E_BROWSER=chrome,
   MEDIQUEUE_E2E_SHOTS tới thư mục ảnh của suite; từ root chạy
   `node --test --test-reporter=tap tests/e2e/<suite>.spec.js`.
   Dừng API và đổi sang DB mới migrate/seed trước suite tiếp theo.
4. Client unit: `node --test --test-reporter=tap` trong client;
   build: `node node_modules/vite/bin/vite.js build` trong client.

## Kiểm UI bổ sung

DB mới khác, T=60 (không chờ đủ T để xác minh no-show), API3017/Vite5187.
Đăng nhập staff_01 từ seed, mở phiên qua UI, rep_a lấy hai phiếu qua API,
staff gọi 001 qua UI, 002 chờ. Không gọi đây là luồng liên tục toàn UI.
Các bước được automation kiểm bằng Playwright với API/DB thật:

- `ui/after-layout.json`: viewport và scrollWidth, đúng một header,
  chiều cao nút, focus, màu tính từ computed styles và browser version.
- `ui/after-{360,390,768,1024,1440}.png`: staff + header/SessionPanel.
- `ui/text-200-percent-390.png`: lấy computed font-size ban đầu của mọi
  phần tử body rồi đặt gấp đôi; kiểm scrollWidth<=innerWidth. Đây là
  text enlargement, **không phải browser zoom**.
- Tab đến link mở board, focus solid 3px; Enter mở /board.
- `ui/empty-390.png`, `pending-390.png`, `offline-390.png`,
  `registering-390.png`: trạng thái thật. Giữ request recall để chụp pending;
  offline bằng browser context, sau đó bật mạng/thử lại, bắt đầu tiếp nhận.
- Bốn cặp màu chữ đạt >=4.5:1. Không kết luận mọi viền control đạt;
  token #8499a4 còn góp ý theo #47/#68.

Giới hạn và checklist từng mục: [review](../../../reviews/3-18-integration-2026-12-14.md).
