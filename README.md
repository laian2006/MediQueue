# MediQueue

**Hệ thống Quản lý Hàng chờ Đăng ký Ngoại trú — Nhóm 11 · Nhập môn Công nghệ Phần mềm (SoICT · HUST)**

> **Báo cáo Đồ án đầy đủ:** **[Đọc trực tiếp REPORT.md (kèm 5 sơ đồ Mermaid)](REPORT.md)** · **[Tải bản PDF (13 trang)](docs/MediQueue_Group11_Final_Report.pdf)**
> **Tài liệu Demo & Nghiệm thu:** [Kịch bản Demo](docs/demo/demo-script.md) · [Checklist phát hành](docs/demo/release-checklist.md) · [Hồ sơ chốt Sprint 3](docs/sprints/sprint-3.md) · [OpenAPI v1](docs/api/openapi.yaml)

MediQueue mô phỏng một quầy đăng ký khám ngoại trú và một hàng chờ FIFO dùng dữ liệu giả lập, xây dựng theo kiến trúc 3 tầng **React (Vite) → Express 5 → PostgreSQL 18**. Toàn bộ 3 Sprint đã hoàn thành, ghép sạch vào `main` và kiểm chứng tự động:

- **Backend (PostgreSQL 18.6 thật):** `371 / 371` test đạt (0 fail, 0 skip) — gồm phân quyền 401/403, idempotency `requestId`, 20 request cấp số đồng thời, 16 ca race hàng chờ và rollback khi ngắt kết nối DB.
- **Client & Build:** `31 / 31` unit test đạt, `vite build` sạch.
- **E2E toàn luồng (`13 / 13` bộ trên DB sạch riêng từng bộ):** `81 / 81` test đạt (0 fail, 0 skip) — gồm chờ `T = 60` giây thật, kiểm tương phản viền WCAG ≥ 3:1, responsive `320–1280px` và phục hồi mất mạng bảng công khai.
- **Thử tải bảng công khai (50 client / 5 phút, cục bộ):** `5.000 / 5.000` GET hợp lệ (`0%` lỗi), `p95 = 91,02 ms` (mục tiêu ≤ 2.000 ms), độ trễ PostgreSQL commit → `/board` tối đa `2.875 ms` (mục tiêu ≤ 5.000 ms).

## Giao diện sản phẩm

| Trang chủ (`/`) | Khu vực người bệnh (`/patient`) |
| --- | --- |
| ![Trang chủ MediQueue](docs/demo/screenshots/01-home.png) | ![Khu vực người bệnh MediQueue](docs/demo/screenshots/04-patient-waiting.png) |
| **Quầy nhân viên (`/staff`)** | **Bảng gọi số công khai (`/board` — ẩn danh)** |
| ![Quầy nhân viên MediQueue](docs/demo/screenshots/03-staff-called.png) | ![Bảng công khai MediQueue](docs/demo/screenshots/05-board-live.png) |

## Chức năng chính & đường dẫn

- **`/` — Trang chủ:** kiểm tra trực tiếp kết nối PostgreSQL (`/api/v1/health`) và điều hướng theo vai trò.
- **`/login` — Đăng nhập:** xác thực cookie `HttpOnly` lưu trên PostgreSQL (`connect-pg-simple`), bảo vệ Origin, đồng bộ đăng xuất giữa các tab.
- **`/patient` — Người bệnh / Đại diện:** chọn hồ sơ trong quyền `patient_access`, lấy số idempotent theo `requestId`, xem số chờ phía trước (`waitingAhead`) và hủy phiếu khi còn `WAITING` (`/patient-demo` dùng dữ liệu mô phỏng).
- **`/staff` — Nhân viên quầy:** mở / ngừng nhận số / đóng phiên (`SessionPanel`), gọi số theo FIFO, gọi lại (đặt lại mốc `T`), bắt đầu tiếp nhận, hoàn tất và ghi vắng sau `T = 60` giây tính theo đồng hồ máy chủ.
- **`/board` — Bảng gọi số công khai:** truy cập ẩn danh không cần đăng nhập, tự cập nhật mỗi 3 giây không chồng lệnh, chỉ trả `{currentTicket, waitingNumbers, updatedAt}` (không chứa họ tên, mã hồ sơ hay ID người bệnh).

## Cài đặt và chạy thử

Yêu cầu: **Node.js 22.12+ (khuyến nghị 24 LTS), npm 10+, PostgreSQL 18**. Dùng `npm ci`, không tạo lockfile của yarn/pnpm.

1. Tạo một cơ sở dữ liệu PostgreSQL riêng (ví dụ `mediqueue_dev`) bằng `createdb` hoặc pgAdmin.
2. Sao chép `server/.env.example` thành `server/.env`, điền `DATABASE_URL` và tạo khóa `SESSION_SECRET` (không commit `.env`):

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Giữ mặc định `PORT=3000`, `CLIENT_ORIGIN=http://localhost:5173`, `COOKIE_SECURE=false`, `NO_SHOW_TIMEOUT_SECONDS=60`.
3. Cài đặt, chạy migration `001–004`, seed dữ liệu giả lập và bật server API (`http://localhost:3000/api/v1`):

   ```bash
   cd server
   npm ci
   npm run db:migrate
   npm run db:seed
   npm run dev
   ```

4. Mở terminal thứ hai từ gốc repo để chạy giao diện (`http://localhost:5173`):

   ```bash
   cd client
   npm ci
   npm run dev
   ```

   *(Dùng nhất quán `localhost` thay vì `127.0.0.1` để khớp `CLIENT_ORIGIN`.)*

### Tài khoản thử (Seed 001 — dữ liệu giả lập)

| Vai trò | Tài khoản | Mật khẩu | Phạm vi |
| --- | --- | --- | --- |
| Nhân viên quầy | `staff_01` | `Demo@12345` | `/staff` — mở/ngừng/đóng phiên, gọi & tiếp nhận lượt |
| Đại diện A | `rep_a` | `Demo@12345` | `/patient` — hồ sơ `P001`, `P002` |
| Đại diện B | `rep_b` | `Demo@12345` | `/patient` — hồ sơ `P002`, `P003` |
| Công khai | *(không cần)* | — | `/board` — xem số đang gọi & danh sách chờ ẩn danh |

Khi demo song song nhân viên, đại diện và bảng công khai trên cùng một máy, mở **3 cửa sổ/profile trình duyệt tách biệt** để cookie và tín hiệu đổi tài khoản không đè nhau. Xem chi tiết tại [kịch bản demo](docs/demo/demo-script.md).

## Kiểm thử và thử tải

```bash
# 1. Backend unit + integration (đặt TEST_DATABASE_URL tới DB test trống riêng)
cd server
npm test

# 2. Client unit + build production
cd ../client
npm test
npm run build
npm run preview
```

Ví dụ đặt `TEST_DATABASE_URL` trước khi chạy `server`:

```powershell
# PowerShell
$env:TEST_DATABASE_URL = 'postgresql://USER:PASSWORD@localhost:5432/mediqueue_test'
npm test
```

- **Kiểm thử E2E (13 bộ Playwright):** xem hướng dẫn chạy từng bộ trên DB sạch tại [tests/README.md](tests/README.md).
- **Thử tải 50 client & độ trễ commit → UI:** xem [tests/load/README.md](tests/load/README.md) và [báo cáo đo tải](docs/testing/load-report.md).

## Cấu trúc thư mục

```text
MediQueue/
├── REPORT.md                 Báo cáo tổng kết đồ án (kèm 5 sơ đồ Mermaid & ảnh thật)
├── CONTRIBUTING.md           Quy trình Git, vòng review 7 chiều & phân quyền tệp chung
├── client/                   Giao diện React (Vite), 5 màn hình & unit tests
├── server/                   Express 5 REST API v1, 6 mô đun nghiệp vụ & integration tests
├── database/
│   ├── migrations/           4 tệp SQL (001_identity → 004_ticket_events) có checksum
│   └── seeds/                Dữ liệu giả lập dùng chung (001_identity.sql)
├── tests/
│   ├── e2e/                  13 bộ kiểm thử toàn luồng Playwright
│   └── load/                 Kịch bản thử tải 50 client / 5 phút
└── docs/
    ├── MediQueue_Group11_Final_Report.pdf   Báo cáo đồ án bản PDF (13 trang)
    ├── api/                  Hợp đồng OpenAPI v1 (openapi.yaml)
    ├── architecture/         Kiến trúc, ERD, máy trạng thái, thiết kế chung v1.0
    ├── demo/                 Kịch bản demo, checklist, hướng dẫn vận hành & ảnh chụp
    ├── modules/              Tài liệu kỹ thuật từng mô đun
    ├── planning/             Kế hoạch Sprint (Excel) & bảng tra 63 task WBS
    ├── requirements/         User stories & Acceptance Criteria từng phân hệ
    ├── sprints/              Hồ sơ điều phối & nghiệm thu các Sprint
    └── testing/              Hồ sơ ca thử, biên bản review chéo & log bằng chứng theo SHA
```

## Phạm vi & Thành viên Nhóm 11

Hệ thống tập trung giải quyết một quầy đăng ký ngoại trú với dữ liệu giả lập; không bao gồm phân loại cấp cứu, bệnh án điện tử, BHYT, thanh toán hay kết nối hệ thống bệnh viện.

- **Lại Quốc Bình An** (`202417090` · Leader): Kiến trúc, điều phối, mô đun phiên (`sessions`).
- **Lê Gia Hưng** (`202417131` · TV1): Xác thực và quyền hồ sơ đại diện (`auth`, `patients`).
- **Lê Đức Anh** (`202417095` · TV2): Cấp số, `requestId` idempotency và đồng thời (`tickets`).
- **Hồ Sỹ Hoàng Anh** (`202417092` · TV3): Quy tắc FIFO và API tiếp nhận (`queue`).
- **Đặng Thành Đạt** (`202417106` · TV4): Giao diện người bệnh và API hủy phiếu `WAITING` (`patient`).
- **Trần Quang Trung** (`202417209` · TV5): Giao diện vận hành quầy nhân viên (`staff`).
- **Phan Trung Trực** (`202417208` · TV6): Khung ứng dụng chung, nhật ký sự kiện, bảng công khai, thử tải & hồ sơ demo (`platform`, `audit`, `public-board`).
