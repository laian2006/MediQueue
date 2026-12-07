# Kiểm thử xuyên mô đun

`e2e/` chứa kiểm thử trình duyệt cho luồng người bệnh, quầy, phiên và bảng công khai. Unit/component test nằm cạnh phần được thử; API/DB test nằm trong `server/tests/integration/`.

Để chạy ca 1.20, khởi động client và API theo [README](../README.md) với DB PostgreSQL thử mới đã migrate/seed, chưa mở phiên và chưa có phiếu. Cài Playwright vào môi trường thử có thể được Node phân giải (ví dụ qua `NODE_PATH`). Dùng Chromium của Playwright hoặc trỏ `MEDIQUEUE_E2E_CHROMIUM` đến trình duyệt Chromium có sẵn.

```powershell
$env:MEDIQUEUE_E2E_URL = 'http://localhost:5173'
node --test tests/e2e/public-board-flow.spec.js
```

Mỗi lần chạy E2E cần DB thử riêng vì ca thử mở phiên, cấp phiếu và gọi số thật.

## Phiên và phục hồi yêu cầu treo — 3.1/3.2

Chạy lần lượt `session-flow.spec.js`, `session-queue-flow.spec.js` và
`session-recovery.spec.js`, mỗi bộ trên một DB app thử mới đã migrate/seed.
Giữ API/client cùng checkout, Origin và proxy khớp địa chỉ UI. Bộ queue
chờ T thật (mặc định 60 giây); bộ recovery giữ request ở trình duyệt và
kiểm tra hết chờ đọc/ghi rồi thử lại, không sửa trạng thái DB.

```powershell
$env:MEDIQUEUE_E2E_URL = 'http://localhost:5173'
node --test tests/e2e/session-recovery.spec.js
```

Recovery dùng Chromium của Playwright hoặc MEDIQUEUE_E2E_CHROMIUM như các
bộ phiên hiện có. Nó không dùng chung một DB đã có phiên từ bộ trước.
Kết quả: [3.1](../docs/testing/cases/3-1.md),
[3.2](../docs/testing/cases/3-2.md). Không lấy ca cố ý tái hiện lỗi trước
sửa làm kết quả đạt của bản cuối.

## Quầy trên hai trình duyệt — 3.16

Ba bộ `staff-flow.spec.js`, `staff-lifecycle-flow.spec.js`, `staff-conflict.spec.js`
dùng chung lựa chọn `MEDIQUEUE_E2E_BROWSER`: `chromium` (mặc định), `chrome`,
`msedge`, `firefox`, `webkit`. Chrome/Edge dùng bản cài trên máy; các engine
còn lại cần browser binary tương ứng của Playwright. Không tự cài framework
vào package/lockfile của dự án. `MEDIQUEUE_E2E_CHROMIUM` giữ cách chọn binary
khi dùng `chromium`; không đặt biến này khi chọn Firefox/WebKit.

```powershell
# Client/API thật đã khởi động với DB app thử MỚI, đã migrate và seed.
$env:MEDIQUEUE_E2E_URL = 'http://localhost:5173'
$env:MEDIQUEUE_E2E_BROWSER = 'chrome' # Lần sau đổi thành msedge.
node --test --test-reporter=tap tests/e2e/staff-flow.spec.js
```

Khởi động lại API với một DB app thử mới trước **mỗi** bộ tiếp theo, kể cả
khi đổi trình duyệt; giữ client origin/proxy khớp API. Chạy lần lượt
`staff-lifecycle-flow.spec.js` rồi `staff-conflict.spec.js`, không chạy đồng
thời trên cùng DB. Bộ conflict hỗ trợ T từ 1 đến 60 giây; T=8 dùng cho vòng
kiểm tra nhanh, T=60 kiểm tra cấu hình mặc định. Đặt T ở môi trường server,
test luôn đọc giá trị thật từ API và chờ thời gian thật, không sửa timestamp
trong DB. Timeout toàn bộ conflict là 10 phút để chạy được T=60.

Đặt `MEDIQUEUE_E2E_SHOTS` tới thư mục đã tạo nếu cần lưu ảnh. Log TAP và ảnh
phải được lưu riêng theo trình duyệt/T để tránh ghi đè. Kết quả và giới hạn
của lần chạy 3.16 nằm ở [báo cáo](../docs/testing/cases/3-16.md).
