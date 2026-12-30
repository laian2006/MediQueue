# Báo cáo Đồ án Nhập môn Công nghệ Phần mềm — MediQueue

**Hệ thống Quản lý Hàng chờ Đăng ký Ngoại trú (Outpatient Registration Queue Management System)**
**Nhóm 11 · Trường Công nghệ Thông tin và Truyền thông (SoICT) · Đại học Bách khoa Hà Nội**

- **Kho mã nguồn:** `https://github.com/laian2006/MediQueue`
- **Phiên bản mã nguồn đã chạy kiểm chứng:** `main@9fa8ff8` (hồ sơ chốt Sprint 3 tại `a41349b`)
- **Kết quả kiểm thử tự động trên PostgreSQL 18.6 + Chromium (29/12/2026):** `371/371` Backend · `31/31` Client · `vite build` đạt · `81/81` E2E qua `13/13` bộ (0 fail, 0 skip)
- **Tài liệu đi kèm:** [Tải báo cáo bản PDF (13 trang)](docs/MediQueue_Group11_Final_Report.pdf) · [Hướng dẫn cài & chạy (README)](README.md) · [Kịch bản Demo](docs/demo/demo-script.md) · [Checklist bàn giao](docs/demo/release-checklist.md) · [Hồ sơ Sprint 3](docs/sprints/sprint-3.md)

> *Ghi chú trước khi đọc:* Toàn bộ con số trong báo cáo này (số commit, số PR, mã lỗi, kết quả test, số đo độ trễ) đều lấy trực tiếp từ lịch sử Git/GitHub và log chạy thật trong repo. Nhóm không dùng các con số ước lượng định tính không kiểm chứng được (như số giờ dự kiến trên bảng tính kế hoạch hay Story Points ban đầu) để đánh giá kết quả làm việc.

## Mục lục

1. [Bài toán, phạm vi và phân tích yêu cầu](#1-bài-toán-phạm-vi-và-phân-tích-yêu-cầu)
2. [Thiết kế hệ thống và các mối quan hệ cốt lõi](#2-thiết-kế-hệ-thống-và-các-mối-quan-hệ-cốt-lõi)
3. [Quy trình làm việc nhóm 7 người chuẩn Công nghệ Phần mềm](#3-quy-trình-làm-việc-nhóm-7-người-chuẩn-công-nghệ-phần-mềm)
4. [Cách nhóm dùng AI để đồng bộ 7 thành viên mà vẫn giữ kiểm duyệt thật](#4-cách-nhóm-dùng-ai-để-đồng-bộ-7-thành-viên-mà-vẫn-giữ-kiểm-duyệt-thật)
5. [Triển khai thực tế và giao diện 5 màn hình](#5-triển-khai-thực-tế-và-giao-diện-5-màn-hình)
6. [Kiểm thử đa tầng, thử tải và các lỗi thật đã xử lý](#6-kiểm-thử-đa-tầng-thử-tải-và-các-lỗi-thật-đã-xử-lý)
7. [Đánh giá tổng kết và bài học rút ra](#7-đánh-giá-tổng-kết-và-bài-học-rút-ra)

---

## 1. Bài toán, phạm vi và phân tích yêu cầu

### 1.1. Bối cảnh và vấn đề thực tế

Ở khu vực đăng ký khám ngoại trú của bệnh viện, trước khi vào phòng khám, người bệnh hoặc người nhà đi cùng đều phải lấy số thứ tự, ngồi chờ đến lượt và làm thủ tục tại quầy. Khi bài toán này chưa được quản lý tập trung bằng phần mềm, có 3 rắc rối rất dễ gặp:

1. **Người chờ không biết mình đang đứng đâu:** Không rõ còn bao nhiêu lượt hợp lệ phía trước (đã bỏ qua các phiếu bị hủy hoặc đã gọi xong), nên mọi người hay đứng dồn trước quầy hỏi liên tục.
2. **Dễ trùng số hoặc gọi chồng khi nhiều người bấm cùng lúc:** Một người nhà có thể lấy số hộ cho nhiều hồ sơ bệnh nhân; mạng yếu khiến người dùng bấm lấy số 2 lần; hoặc hai cửa sổ nhân viên bấm gọi số cùng lúc nếu không khóa dữ liệu sẽ gọi đè lượt đang tiếp nhận.
3. **Màn hình công khai dễ lộ thông tin cá nhân:** Bảng gọi số ở sảnh phải để ai đi qua cũng xem được (không bắt đăng nhập), nhưng nếu lấy chung dữ liệu với API nội bộ thì rất dễ lộ họ tên, mã hồ sơ hay thông tin nhạy cảm của bệnh nhân.

### 1.2. Chốt phạm vi rõ ràng (In-Scope / Out-of-Scope)

Ngay từ tuần chuẩn bị (Tuần 9), nhóm thống nhất khoanh phạm vi vừa sức để làm cho tới nơi tới chốn phần lõi nghiệp vụ, đồng thời và kiểm thử, thay vì vẽ thật nhiều tính năng rồi làm sơ sài:

| Hạng mục | Trong phạm vi (nhóm làm) | Ngoài phạm vi (nhóm không làm) |
| --- | --- | --- |
| Quy mô quầy | 1 quầy đăng ký ngoại trú, 1 hàng chờ thông thường theo thứ tự FIFO. | Đa quầy song song, phân loại cấp cứu (triage), hàng ưu tiên. |
| Tài khoản & hồ sơ | Dữ liệu giả lập có sẵn qua seed (`staff_01`, `rep_a`, `rep_b`, hồ sơ `P001`–`P003`). | Bệnh án điện tử (EMR), BHYT, thanh toán viện phí, kết nối HIS bệnh viện. |
| Luồng nghiệp vụ | Mở/ngừng/đóng phiên; lấy số chống trùng (`requestId`); xem số chờ phía trước; hủy khi `WAITING`; gọi, gọi lại, bắt đầu, hoàn tất, ghi vắng sau thời gian `T = 60` giây. | Tự động hủy/đánh vắng không qua xác nhận nhân viên; đặt lịch khám theo bác sĩ. |
| Bảng công khai | Trang `/board` ẩn danh, tự cập nhật mỗi 3 giây, có cảnh báo khi mất mạng và tự phục hồi. | Loa đọc số tự động, bảng LED phần cứng. |

### 1.3. Quan hệ giữa Tác nhân và Use Case

Hệ thống có đúng **3 nhóm tác nhân** với ranh giới quyền tách biệt rõ ràng:

```mermaid
flowchart LR
    REP(["Người bệnh / Người đại diện\n(rep_a, rep_b)"])
    STAFF(["Nhân viên quầy\n(staff_01)"])
    PUBLIC(["Người xem bảng công khai\n(Không đăng nhập)"])

    subgraph MediQueue["Hệ thống MediQueue"]
        UC1["Đăng nhập / Đăng xuất\n(/login)"]
        UC2["Chọn hồ sơ được ủy quyền\n(/patients)"]
        UC3["Lấy số & Xem phiếu / Vị trí chờ\n(/patient)"]
        UC4["Hủy phiếu đang WAITING"]
        UC5["Mở / Ngừng cấp số / Đóng phiên\n(/staff · SessionPanel)"]
        UC6["Gọi số FIFO / Gọi lại / Tiếp nhận\nHoàn tất / Ghi vắng sau T=60s"]
        UC7["Xem số đang gọi & danh sách chờ\n(/board — không có PII)"]
    end

    REP --> UC1
    REP --> UC2
    REP --> UC3
    REP --> UC4
    STAFF --> UC1
    STAFF --> UC5
    STAFF --> UC6
    PUBLIC --> UC7
```

### 1.4. Yêu cầu Phi chức năng (NFR) có tiêu chí đo cụ thể

Mọi NFR của MediQueue đều viết theo dạng đo được, kiểm chứng được:

| Nhóm NFR | Yêu cầu đặt ra | Cách thiết kế & kết quả kiểm chứng thật |
| --- | --- | --- |
| **Bảo mật & phân quyền** | Không tin `role`/`userId` gửi từ client; đại diện chỉ thấy hồ sơ được cấp quyền; `/board` không lộ PII. | Cookie `HttpOnly` lưu trên PostgreSQL (`connect-pg-simple`), kiểm `Origin` chống CSRF, băm mật khẩu `scrypt` + `timingSafeEqual`. Kiểm bằng ma trận 401/403 (WBS 2.4/3.4) và assert JSON ẩn danh trên `/api/v1/public/board`. |
| **Nhất quán & đồng thời** | Không cấp trùng số, không để 1 hồ sơ có 2 phiếu hoạt động, không gọi 2 lượt lên cùng 1 quầy, lỗi ghi log phải rollback. | Khóa dòng phiên `SELECT ... FOR UPDATE` trong `withTransaction` + 4 partial unique index ở PostgreSQL. Test thật 20 request đồng thời (3.7) và 16 ca race HTTP/DB (3.10). |
| **Độ bền & phục hồi** | Đứt kết nối DB giữa giao dịch không làm sập server; mất mạng ở giao diện không xóa trắng số đang hiện. | Bắt sự kiện `error` trên DB client trong `withTransaction` (#42); `SessionPanel` timeout 10 giây + tự đọc lại trạng thái (#45); `/board` giữ dữ liệu cũ kèm cảnh báo và nút Thử lại. |
| **Hiệu năng & độ trễ** | 50 client đọc `/board` mỗi 3s trong 5 phút; p95 API ≤ 2.000 ms; độ trễ từ lúc DB commit đến khi `/board` hiện ≤ 5.000 ms. | Đo thực tế trên máy cục bộ loopback (WBS 3.19 · #77): `5.000/5.000` GET không lỗi, `p95 = 91,02 ms`, độ trễ commit → DOM `/board` tối đa `2.875 ms`. |
| **Tiếp cận & responsive** | 5 màn hình cùng bộ giao diện, viền điều khiển đạt độ tương phản WCAG ≥ 3:1, thao tác bàn phím tốt, zoom 200% không tràn ngang. | Token chung `--mq-control-border: #7a8f9a` (#78/#83/#81) đạt `3,375:1` trên nền trắng; pass `integration-ui.spec.js` `9/9` ở 1280/640/390/320px và zoom 200%. |

### 1.5. Ma trận Truy vết Yêu cầu (Requirements Traceability Matrix — RTM)

Đây là mối liên kết xuyên suốt chuẩn môn CNPM từ yêu cầu ban đầu → công việc WBS → mã nguồn/API → bộ kiểm thử chạy thật trên `main@9fa8ff8`:

| Nhóm yêu cầu | Mã WBS | Module & API / Route chính | Kiểm thử xác minh thực tế | Trạng thái (`9fa8ff8`) |
| --- | --- | --- | --- | --- |
| **AUTH / PAT** Đăng nhập, quyền 401/403, hồ sơ đại diện, logout đa tab | 1.4, 1.5, 2.4, 2.5, 3.4, 3.5 | `server/src/modules/auth/`, `patients/`, `LoginPage.jsx` (`POST /auth/login`, `/logout`, `GET /patients`) | `server/tests/integration/` (auth & permission matrix), `tests/e2e/auth-logout.spec.js` (`8/8`) | Đạt |
| **SES** Mở, ngừng nhận số, đóng phiên, phục hồi treo request | 1.1, 1.2, 2.1, 2.2, 3.1, 3.2 | `server/src/modules/sessions/`, `SessionPanel.jsx` (`POST /sessions`, `/stop`, `/close`, `GET /sessions/current`) | `session-flow` (`9/9`), `session-queue-flow` (`4/4`, T=60s), `session-recovery` (`3/3`) | Đạt |
| **TIC** Cấp số tăng dần, 1 phiếu hoạt động/hồ sơ, `requestId` idempotent, `waitingAhead` | 1.7, 1.8, 2.7, 2.8, 3.7, 3.8 | `server/src/modules/tickets/` (`POST /tickets`, `GET /tickets/active`, `GET /tickets/:id`) | `ticket-concurrency.test.js` (20 req), `ticket-persistence.test.js`, `patient-flow` (`5/5`) | Đạt |
| **CANCEL & PATIENT UI** Giao diện người bệnh, cách ly đổi hồ sơ, hủy phiếu `WAITING` | 1.13, 1.14, 2.13, 2.14, 3.13, 3.14 | `ticket-cancel.service.js`, `PatientPage.jsx` (`POST /tickets/:id/cancel`) | `patient-cancel` (`1/1`, T=60s), `patient-isolation` (`3/3`), `bug/80` (#81) | Đạt |
| **QUE & STAFF UI** FIFO, quầy bận, gọi lại, bắt đầu, hoàn tất, ghi vắng sau T=60s | 1.10, 1.11, 1.16, 1.17, 2.10, 2.11, 2.16, 2.17, 3.10, 3.16, 3.17 | `server/src/modules/queue/`, `StaffPage.jsx` (`/queue/call-next`, `/recall`, `/start`, `/complete`, `/no-show`) | `queue-concurrency` (16 races), `staff-flow` (`15/15`), `staff-lifecycle-flow` (`11/11`), `staff-conflict` (`11/11`) | Đạt |
| **BRD & AUD** Bảng công khai ẩn danh 3s, audit nguyên tử, thử tải 50 client | 1.19, 1.20, 2.19, 2.20, 3.19, 3.20 | `public-board/`, `audit/append-ticket-event.js`, `BoardPage.jsx` (`GET /public/board`) | `public-board-flow` (`1/1`), `sprint-2-integration` (`1/1`), `integration-ui` (`9/9`), `tests/load/board.mjs` | Đạt |

---

## 2. Thiết kế hệ thống và các mối quan hệ cốt lõi

### 2.1. Kiến trúc 3 tầng và quan hệ phụ thuộc giữa các mô đun

Nhóm chọn kiến trúc 3 tầng rõ ràng: **React + Vite** (Client) → **Express 5 REST API v1** (Server) → **PostgreSQL 18** (Database). Server giữ tối giản chỉ 4 thư viện trực tiếp (`express`, `express-session`, `connect-pg-simple`, `pg`), khóa cứng phiên bản qua `package-lock.json` để ai cài lại bằng `npm ci` cũng ra đúng một môi trường.

Về thiết kế phần mềm, nhóm áp dụng nguyên tắc **High Cohesion, Low Coupling** (mỗi mô đun tự lo trọn vẹn phần việc của mình và chỉ nói chuyện với mô đun khác qua interface/service chung, không tự ý query chéo bảng của nhau):

```mermaid
flowchart TB
    subgraph Client["Tầng Giao diện — React + Vite (client/src · 51 tệp)"]
        LoginUI["LoginPage\n(auth)"]
        PatientUI["PatientPage\n(patient)"]
        StaffUI["StaffPage\n(staff)"]
        SessionUI["SessionPanel\n(sessions · nhúng vào StaffPage)"]
        BoardUI["BoardPage\n(public-board)"]
        HttpClient["shared/api/http.js + shared/styles/tokens.css"]
        StaffUI -->|import trực tiếp| SessionUI
        LoginUI & PatientUI & StaffUI & SessionUI & BoardUI --> HttpClient
    end

    subgraph Server["Tầng Nghiệp vụ — Express 5 API v1 (server/src · 77 tệp)"]
        MW["Middleware chuỗi: no-store → Origin → express.json(32kb) → Session PG"]
        AuthMod["auth + patients\n(authenticate · requireStaff · requireRepresentative · patientAccess)"]
        SesMod["sessions\n(mở · ngừng · đóng)"]
        TicMod["tickets\n(issue · query · cancel)"]
        QueMod["queue\n(rules FIFO · call-next · recall · start · complete · no-show)"]
        BrdMod["public-board\n(DTO ẩn danh)"]
        SharedDB["shared/db/transaction.js (withTransaction) + audit/append-ticket-event.js"]

        MW --> AuthMod
        MW --> SesMod & TicMod & QueMod & BrdMod
        TicMod -->|kiểm quyền hồ sơ| AuthMod
        SesMod & TicMod & QueMod -->|khóa phiên + ghi log cùng TX| SharedDB
    end

    subgraph DB["Tầng Dữ liệu — PostgreSQL 18 (4 Migrations có checksum)"]
        PG[("users · patient_profiles · patient_access\nqueue_sessions · tickets · ticket_events · auth_sessions")]
    end

    HttpClient -->|"Vite proxy /api → :3000\nREST JSON + Cookie HttpOnly"| MW
    SharedDB & AuthMod & BrdMod -->|"SQL tham số hóa"| PG
```

Một vài quyết định kiến trúc đáng chú ý:
- **Dependency Injection bằng factory trong `server/src/app/routes.js`:** Mọi service nhận `pool`, `withTransaction`, `patientAccess`, `appendTicketEvent` qua tham số khởi tạo thay vì import cứng global. Nhờ đó unit test có thể mock sạch để chạy trong vài trăm mili-giây mà không cần DB, còn integration test thì truyền pool PostgreSQL thật.
- **Tái sử dụng component theo đúng quyền sở hữu:** `StaffPage.jsx` (Trung làm) import trực tiếp `SessionPanel.jsx` (An làm), không sao chép lại logic quản lý phiên.
- **Thứ tự middleware trong `server/src/app/app.js`:** mọi response API đều gắn `Cache-Control: no-store`, sau đó qua `createOriginMiddleware` (chặn cross-origin), `express.json({ limit: '32kb' })`, `sessionMiddleware` (PostgreSQL store), rồi mới vào từng router con (`authenticate` → `requireStaff`/`requireRepresentative` → kiểm tra input → `PatientAccess` → nghiệp vụ).

### 2.2. Mô hình Dữ liệu & Quan hệ Thực thể (ERD)

Lược đồ cơ sở dữ liệu được chia thành **4 tệp migration tuần tự có checksum** (`database/migrations/001_identity.sql` → `004_ticket_events.sql`), chạy trong transaction bởi `server/scripts/database.js`:

```mermaid
erDiagram
    users ||--o{ patient_access : "được cấp quyền"
    patient_profiles ||--o{ patient_access : "thuộc hồ sơ"
    users ||--o{ queue_sessions : "mở / ngừng / đóng"
    queue_sessions ||--o{ tickets : "chứa phiếu"
    patient_profiles ||--o{ tickets : "của người bệnh"
    users ||--o{ tickets : "cấp bởi (issued_by)"
    tickets ||--o{ ticket_events : "lịch sử trạng thái"
    users ||--o{ ticket_events : "thực hiện bởi (actor)"

    users {
        uuid user_id PK
        text username UK
        text display_name
        text password_hash
        text role "STAFF | REPRESENTATIVE"
    }
    patient_profiles {
        uuid patient_id PK
        text code UK
        text display_name
    }
    patient_access {
        uuid user_id PK, FK
        uuid patient_id PK, FK
    }
    queue_sessions {
        uuid session_id PK
        text status "OPEN | STOPPED | CLOSED"
        int last_issued_number
        uuid opened_by FK
        uuid stopped_by FK
        uuid closed_by FK
    }
    tickets {
        uuid ticket_id PK
        uuid session_id FK
        uuid patient_id FK
        uuid issued_by_user_id FK
        uuid request_id
        int number
        text status "WAITING..NO_SHOW"
        timestamptz last_called_at
    }
    ticket_events {
        uuid event_id PK
        uuid ticket_id FK
        uuid actor_user_id FK
        text action "ISSUED..NO_SHOW"
        text from_status
        text to_status
        timestamptz occurred_at
    }
```

Thay vì chỉ kiểm tra điều kiện bằng `if/else` ở Node.js (rất dễ thủng khi 2 request đến song song), nhóm đặt **4 ràng buộc cứng ngay trong PostgreSQL**:
1. **`uq_queue_sessions_single_active`** (`ON queue_sessions ((1)) WHERE status IN ('OPEN', 'STOPPED')`): Đảm bảo toàn hệ thống chỉ có tối đa 1 phiên chưa đóng. *(Nếu đặt `UNIQUE(status)` sẽ bị lỗi logic cho phép 1 phiên `OPEN` tồn tại cùng lúc với 1 phiên `STOPPED` — nhóm cố tình dùng hằng số `(1)` để khóa chéo cả hai trạng thái).*
2. **`uq_tickets_active_patient`** (`(session_id, patient_id) WHERE status IN ('WAITING', 'CALLED', 'REGISTERING')`): Mỗi hồ sơ chỉ có tối đa 1 phiếu đang hoạt động trong một phiên, bất kể `rep_a` hay `rep_b` là người bấm lấy số.
3. **`uq_tickets_counter_slot`** (`(session_id) WHERE status IN ('CALLED', 'REGISTERING')`): Tại mỗi thời điểm chỉ có tối đa 1 phiếu đang chiếm quầy.
4. **`uq_tickets_request`** (`(issued_by_user_id, request_id)`) và **`uq_tickets_session_number`** (`(session_id, number)`): Số thứ tự được tăng từ `queue_sessions.last_issued_number` sau khi khóa dòng phiên bằng `FOR UPDATE` (không bao giờ dùng `COUNT(*)`), còn `request_id` đảm bảo gửi lại cùng yêu cầu khi mạng rớt sẽ trả lại đúng phiếu cũ chứ không cấp số thứ hai.

Bảng `ticket_events` là **append-only** (ứng dụng không bao giờ `UPDATE` hay `DELETE`, không dùng `ON DELETE CASCADE`) và luôn ghi trên cùng DB client với thao tác chính nên hễ ghi log lỗi là rollback toàn bộ.

### 2.3. Máy trạng thái Phiếu và Vòng đời Phiên

Toàn bộ quy tắc chuyển trạng thái nằm tập trung ở `server/src/modules/queue/queue.rules.js`, chuyển một chiều và không cho quay ngược từ 3 trạng thái cuối (`COMPLETED`, `CANCELLED`, `NO_SHOW`):

```mermaid
stateDiagram-v2
    [*] --> WAITING : POST /tickets (phiên OPEN)
    WAITING --> CANCELLED : POST /tickets/:id/cancel [đại diện có quyền]
    WAITING --> CALLED : POST /queue/call-next [quầy rảnh · chọn số nhỏ nhất FIFO]
    CALLED --> CALLED : POST /queue/tickets/:id/recall [đặt lại mốc T]
    CALLED --> NO_SHOW : POST /queue/tickets/:id/no-show [elapsed >= T=60s theo server]
    CALLED --> REGISTERING : POST /queue/tickets/:id/start
    REGISTERING --> COMPLETED : POST /queue/tickets/:id/complete
    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
```

Vòng đời phiên đăng ký (`QueueSession`) đi kèm với phiếu như sau:

```mermaid
stateDiagram-v2
    [*] --> OPEN : POST /sessions [không có phiên OPEN/STOPPED]
    OPEN --> STOPPED : POST /sessions/:id/stop [ngừng cấp mới, vẫn xử lý phiếu cũ]
    STOPPED --> CLOSED : POST /sessions/:id/close [số phiếu hoạt động == 0]
    CLOSED --> [*]
```

### 2.4. Sơ đồ tuần tự luồng nghiệp vụ chính (Sequence Diagram)

Luồng phối hợp đầy đủ giữa người đại diện, nhân viên quầy và bảng gọi số công khai:

```mermaid
sequenceDiagram
    actor Rep as Người đại diện (rep_a)
    participant API as Express API v1
    participant PG as PostgreSQL 18
    actor Staff as Nhân viên (staff_01)
    actor Board as Bảng công khai (/board)

    Staff->>API: POST /api/v1/sessions (Mở phiên)
    API->>PG: INSERT queue_sessions (OPEN)
    PG-->>API: sessionId
    API-->>Staff: 201 OPEN

    Rep->>API: POST /api/v1/tickets {sessionId, P001, requestId}
    API->>PG: BEGIN · SELECT session FOR UPDATE · cấp số 001 · INSERT ticket + ISSUED event · COMMIT
    API-->>Rep: 201 Ticket #001 (WAITING)

    Board->>API: GET /api/v1/public/board (poll mỗi 3s, không cookie)
    API->>PG: SELECT current + waiting numbers
    API-->>Board: {currentTicket: null, waitingNumbers: [1]}

    Staff->>API: POST /api/v1/queue/call-next
    API->>PG: BEGIN · FOR UPDATE · WAITING -> CALLED · ghi CALLED event · COMMIT
    API-->>Staff: 200 Ticket #001 (CALLED, T=60s)

    Board->>API: GET /api/v1/public/board
    API-->>Board: {currentTicket: {number: 1, status: CALLED}, waitingNumbers: []}

    Staff->>API: POST /start rồi POST /complete
    API->>PG: CALLED -> REGISTERING -> COMPLETED + events
    API-->>Staff: 200 Ticket #001 (COMPLETED)
```

---

## 3. Quy trình làm việc nhóm 7 người chuẩn Công nghệ Phần mềm

### 3.1. Vì sao chọn phát triển tăng trưởng 3 Sprint?

Nhóm có 7 người làm trong thời gian môn học ngắn, nhiều phần phụ thuộc chéo nhau (ví dụ: Đạt làm giao diện người bệnh cần API lấy số của Đức Anh; Trung làm quầy nhân viên cần API hàng chờ của Hoàng Anh và `SessionPanel` của An). Nếu làm theo kiểu Waterfall (code xong hết mới ghép cuối kỳ) thì chắc chắn đến tuần cuối sẽ vỡ tích hợp.

Vì thế nhóm chia 63 task WBS ([task-map.md](docs/planning/task-map.md)) chạy qua **3 Sprint tăng trưởng**, quản lý rõ phụ thuộc **FS (Finish-to-Start)** và **FF (Finish-to-Finish)**, cuối mỗi Sprint đều phải ghép chạy thật trên PostgreSQL:

- **Sprint 1 — Dựng khung & luồng chạy đầu tiên:** Chốt Thiết kế chung v1.0, ERD, máy trạng thái và OpenAPI trước khi code; dựng khung React/Express/PostgreSQL (1.19), 4 migration + seed, đăng nhập, mở phiên, cấp số, gọi FIFO cơ bản và bảng công khai `/board` (1.20).
- **Sprint 2 — Hoàn thiện nghiệp vụ & ngoại lệ:** Làm đủ ngừng/đóng phiên, gọi lại/bắt đầu/hoàn tất/ghi vắng sau T, hủy phiếu `WAITING`, gửi lại `requestId` idempotent, phân quyền nhiều đại diện (`rep_a`, `rep_b`), đồng bộ đăng xuất giữa các tab và cài sạch độc lập trên máy khác (2.20 · PR #49).
- **Sprint 3 — Kiểm thử đồng thời, tải, chuẩn hóa UI & chốt bản demo:** Bổ sung bộ test tranh chấp (20 request cấp số, 16 race queue), kiểm thử rớt DB giữ API sống (#42), thống nhất UI 5 màn hình đạt độ tương phản viền WCAG ≥ 3:1 (#78/#83/#81), vá lỗi phản hồi muộn sau logout (#76) và treo phiên (#45), chạy đo tải 50 client (#77) và kiểm chứng lại toàn bộ trên cùng 1 SHA `main@9fa8ff8`.

### 3.2. Phân công sở hữu và thống kê đóng góp kiểm chứng từ Git/GitHub

Số liệu dưới đây trích thẳng từ `git shortlog -sn main` và `gh pr list --state merged` tại `main@a41349b` (tổng **180 commits trên `main`** và **64 PR đã merge**):

| Vai trò | Thành viên (MSSV · GitHub) | Phân hệ phụ trách chính | Ghi nhận thực tế trên GitHub / `main` | Đầu ra kỹ thuật chính |
| --- | --- | --- | --- | --- |
| Leader | Lại Quốc Bình An (`202417090` · `laian2006`) | Kiến trúc, điều phối, mô đun `sessions` | 76 commits trên `main` · ghép 64 PR · nhánh `1.1–3.3`, `bug/45` | `002_sessions.sql`, API/UI phiên, sửa lỗi treo #45, hồ sơ Sprint 1–3 |
| TV1 | Lê Gia Hưng (`202417131` · `ynud2502`) | `auth`, `patients`, `LoginPage` | 13 PR merged · 15 commits | `001_identity.sql`, `authenticate`, ma trận quyền 401/403, logout đa tab, #83 |
| TV2 | Lê Đức Anh (`202417095` · `lddasiucute`) | `tickets` (cấp số, tra cứu, đồng thời) | 9 PR merged · 14 commits | `003/004` SQL, `requestId` idempotent, test 20 req đồng thời, sửa rớt DB #42, log cài sạch 2.20 |
| TV3 | Hồ Sỹ Hoàng Anh (`202417092` · `hohoanganh2605`) | `queue` (FIFO, vòng đời tiếp nhận) | 7 PR merged · 33 commits | `queue.rules.js`, API gọi/gọi lại/tiếp nhận/vắng, 16 ca race (#70/#71) |
| TV4 | Đặng Thành Đạt (`202417106` · `Datdang06`) | `PatientPage` & API hủy `WAITING` | 11 PR merged · 13 commits | Giao diện người bệnh responsive, `cancelWaiting`, 3 bộ E2E patient, #81, #82 |
| TV5 | Trần Quang Trung (`202417209` · `trunglaca89`) | `StaffPage` (vận hành quầy) | 14 PR merged · 16 commits | Màn hình quầy, đếm ngược T, 3 bộ E2E Chrome/Edge, sửa lỗi logout muộn #76 |
| TV6 | Phan Trung Trực (`202417208` · `phantt194`) | Khung chung, `audit`, `/board`, tải & demo | 10 PR merged · 13 commits | Khung app, `withTransaction`, `appendTicketEvent`, `/board`, đo tải #77, gói demo #78 |

### 3.3. Quản lý cấu hình phần mềm (SCM) & Vòng review chéo 7 người

Nhóm giữ kỷ luật Git gọn gàng theo [CONTRIBUTING.md](CONTRIBUTING.md):
- **Tên nhánh cố định theo WBS/Issue:** `task/<WBS>` cho tính năng (như `task/3.5-r2`), `bug/<số Issue>` cho sửa lỗi (như `bug/75`, `bug/80`). Không tạo PR rỗng cho họp hành.
- **Khóa nhánh chính:** Bật GitHub Ruleset `Protect-main` (chặn xóa nhánh, chặn force-push, chỉ Leader merge sau khi kiểm tra).
- **Phân quyền rõ trên tệp dùng chung:** Trực giữ `routes.js`, `transaction.js`, `package.json`, `tokens.css`; Hưng giữ `authenticate.js` và phần xác thực của `http.js`; An giữ thiết kế chung và `openapi.yaml`. Ai cần sửa tệp chung đều báo chủ tệp hoặc tách PR phối hợp — nhờ vậy cả **9 PR đợt chốt cuối kỳ** (`#49, #64, #76, #77, #78, #79, #81, #82, #83`) merge về `main` với **0 xung đột file**.
- **Vòng review chéo 7 chiều:** `Trực → An → Hưng → Đức Anh → Hoàng Anh → Đạt → Trung → Trực` (người bên trái review PR của người bên phải). Mỗi PR gửi lên phải kèm log test chạy thật và SHA cụ thể trong `docs/testing/evidence/`.

---

## 4. Cách nhóm dùng AI để đồng bộ 7 thành viên mà vẫn giữ kiểm duyệt thật

### 4.1. Bài học trước khi dùng AI: vì sao không được "prompt xong bỏ đấy"?

Khi cả 7 thành viên trong nhóm đều có thể dùng công cụ AI hỗ trợ lập trình (ChatGPT, Codex, agent CLI), rủi ro lớn nhất không phải là thiếu code mà là **mất kiểm soát chất lượng và lệch chuẩn giữa các thành viên**:
- Nếu mỗi người tự mô tả lại bài toán cho AI theo cách hiểu riêng của mình, AI của 7 người sẽ sinh ra 7 kiểu đặt tên trường JSON, mã lỗi HTTP và màu sắc CSS khác nhau — lúc ghép lại chắc chắn gãy.
- Nếu tin lời AI báo "đã sửa xong, code chạy đúng rồi" mà không tự chạy lại trên PostgreSQL thật, rất dễ bỏ lọt lỗi đồng thời hoặc tài liệu viết lệch so với code thật.
- Nếu phó mặc cho AI tự chạy lệnh commit, push thẳng hay tự viết comment/duyệt PR mà người không kiểm tra kỹ, cả nhóm sẽ không hiểu mã mình viết gì và mất sạch giá trị học môn Công nghệ Phần mềm.

Vì vậy, nhóm đặt nguyên tắc dùng AI rất rõ ràng: **AI chỉ là công cụ tăng tốc dưới sự kiểm soát của từng thành viên, còn thiết kế, kiểm chứng thực nghiệm và quyền chốt/merge thuộc về con người.**

### 4.2. Cách nhóm tổ chức để 7 người dùng AI vẫn ra một sản phẩm thống nhất

1. **Chốt "bộ tài liệu chuẩn chung" ngay trong Git trước khi ai mở AI lên code:**
   Thay vì truyền miệng, nhóm đưa hết thiết kế vào repo trước: [shared-design-v1.0.md](docs/architecture/shared-design-v1.0.md), [openapi.yaml](docs/api/openapi.yaml), mẫu giao diện [ui-reference.html](docs/design/ui-reference.html) / [ui-reference.css](docs/design/ui-reference.css), quy định ranh giới tệp [CONTRIBUTING.md](CONTRIBUTING.md) và [task-map.md](docs/planning/task-map.md). Khi làm task nào, thành viên đều bám đúng tài liệu trong Git để làm ngữ cảnh đầu vào — nhờ đó code và UI của 7 người khớp nhau về tên trạng thái, cấu trúc lỗi `{error: {code, message}}` và biến CSS `--mq-*`.
2. **Chia rõ việc AI hỗ trợ vs việc thành viên bắt buộc tự quyết:**
   - *AI hỗ trợ tốt:* gợi ý các ca test biên (401/403, race condition, mất mạng), viết khung kịch bản Playwright E2E, viết script đo tỷ lệ tương phản màu WCAG, rà soát xem tài liệu có lệch với code không.
   - *Thành viên bắt buộc tự làm và tự quyết:* chốt kiến trúc, chọn cơ chế khóa `FOR UPDATE`, quyết định phương án xử lý khi có xung đột thiết kế (như chọn màu `#7a8f9a`), đọc từng dòng `git diff`, chạy thử thật trên PostgreSQL/Chrome và quyết định duyệt hay yêu cầu sửa trên PR.
3. **Quy trình tự kiểm duyệt bắt buộc trước khi gửi PR:**
   Mỗi khi có mã hoặc tài liệu do AI hỗ trợ sinh ra, thành viên không được đẩy bừa lên GitHub mà phải qua đủ 4 bước:
   - *(i)* Đọc lại `git diff` để chắc chắn không có code thừa, không sửa nhầm tệp dùng chung của bạn khác, không lộ `.env`/mật khẩu.
   - *(ii)* Tự chạy test thật trên PostgreSQL 18 và trình duyệt thật trên máy mình (không dùng mock để giả vờ pass phần tích hợp).
   - *(iii)* Xuất log TAP / ảnh chụp vào `docs/testing/evidence/<WBS>/` ghi rõ commit SHA nào đã chạy, môi trường nào, phần nào chưa chạy thì ghi thẳng là "chưa chạy".
   - *(iv)* Mở PR trên nhánh riêng để người phụ trách trong vòng review đọc lại, chạy kiểm chứng độc lập và nhận xét; các PR có AI hỗ trợ đều ghi nhận minh bạch ngay trong mô tả (như `#76`, `#78`, `#79`, `#82`).

### 4.3. Ba vụ thực tế nhờ người tự kiểm duyệt đã chặn được lỗi trước khi merge

Quy trình kiểm duyệt này không phải viết cho đẹp mà thực sự đã cứu nhóm khỏi 3 lỗi rất khó chịu:

- **Vụ 1 — PR `#64` (`task/3.9` — Tài liệu mô tả sai thứ tự kiểm tra API):**
  Bản đầu của PR `#64` ghi `POST /tickets` kiểm tra lỗi đầu vào `400` trước khi kiểm tra đăng nhập `401`/`403` (chép lại từ bản phân tích cũ). Khi review ngày 12/12 và 14/12, An và Hưng không duyệt theo cảm tính mà gọi thẳng `POST /tickets` vào API chạy trên PostgreSQL thật: chưa đăng nhập gửi `{}` trả `401`, đăng nhập `STAFF` trả `403`, đăng nhập `rep_a` mới trả `400` (chỉ JSON lỗi cú pháp mới trả `400` ở tầng parser `express.json`). Cả hai đều đánh **Request changes** chặn merge, yêu cầu giữ nguyên code đang chạy đúng và sửa lại đoạn tài liệu khớp với thực tế (`d6ab96f`) rồi mới cho merge.
- **Vụ 2 — Issue `#75` / PR `#76` (`bug/75` — Phản hồi muộn sau đăng xuất ở quầy nhân viên):**
  Lúc test chéo luồng đăng xuất, nhóm phát hiện nếu nhân viên vừa bấm **Gọi lại** xong bấm **Đăng xuất** ngay trước khi phản hồi `200` kịp về, `StaffPage` cũ vẫn chạy `refresh()` trong `finally` làm bắn thêm 1 lệnh `GET /api/v1/sessions/current` dù màn hình đã quay về `/login`. Trung sửa bằng `viewVersion` ref và viết ca Playwright giữ phản hồi `/recall` thật để tái hiện. Đạt tự kéo về kiểm chứng độc lập trên cả Chrome 159 lẫn Edge 159 (đạt `46/46` E2E trên mỗi trình duyệt) xác nhận trên `main` cũ bị đúng 1 GET thừa và sau khi sửa thì hết hẳn.
- **Vụ 3 — Issue `#47`, `#80` & 3 PR `#78`, `#81`, `#83` (Độ tương phản viền UI dưới chuẩn WCAG):**
  Khi đo trực tiếp màu computed style trên trình duyệt, nhóm thấy viền `#8499a4` trên nền trắng chỉ đạt `2,969:1` (dưới mức tối thiểu `3:1` của WCAG). Thay vì để một bạn tự ý sửa đè CSS của cả nhóm, Leader chốt màu `--mq-control-border: #7a8f9a` (`3,375:1` trên trắng) và tách đúng 3 PR theo người giữ tệp: Trực sửa biến gốc trong `tokens.css` (`#78`), Hưng nối ô đăng nhập trong `auth.css` (`#83`), Đạt nối ô chọn hồ sơ và nút thử lại trong `patient.css` (`#81`). Sau khi ghép cả 3 PR vào `main`, ca test tự động `integration-ui.spec.js` pass `9/9`.

### 4.4. Minh bạch hai ngoại lệ thực tế ở đợt chốt cận hạn (29/12/2026)

Để báo cáo trung thực tuyệt đối với lịch sử GitHub:
1. Với **PR `#81` và `#82`** của Đạt, theo vòng review ban đầu Hoàng Anh là người review; nhưng sát hạn tối 29/12 chưa có lượt review của Hoàng Anh nên Leader (An) đã trực tiếp rà diff, kiểm tra bằng chứng và merge để kịp chốt bản demo (có ghi rõ lý do ngay trong comment PR và [sprint-3.md](docs/sprints/sprint-3.md)).
2. Với **commit cập nhật tài liệu chốt Sprint 3 (`a41349b`)** sau khi chạy xong toàn bộ 483/483 test trên `main@9fa8ff8`, Leader đẩy trực tiếp 3 file markdown (`README.md`, `sprint-3.md`, `release-checklist.md`) bằng quyền quản trị nhánh để khóa trạng thái cuối trước buổi thuyết trình, và sử dụng trợ lý CLI chạy các thao tác duyệt/merge hàng loạt **chỉ sau khi Leader đã xem và phê duyệt chi tiết từng PR**.

---

## 5. Triển khai thực tế và giao diện 5 màn hình

### 5.1. Những điểm kỹ thuật xử lý kỹ trong code

- **Chống đua lệnh (Concurrency):** Mọi thao tác cấp số, gọi số, ngừng/đóng phiên đều bọc trong `withTransaction` (`server/src/shared/db/transaction.js`) và khóa hàng phiên bằng `SELECT ... FOR UPDATE` trước khi đụng vào bảng `tickets`.
- **Gửi lại an toàn (`requestId`):** Khi mạng lag lúc bấm lấy số, `ticket-issue.service.js` kiểm tra khóa `(issued_by_user_id, request_id)` cả trước và trong giao dịch; gửi lại đúng yêu cầu cũ trả về đúng phiếu cũ, còn cố dùng khóa cũ cho hồ sơ/phiên khác bị chặn bằng `409 IDEMPOTENCY_CONFLICT`.
- **Đếm ngược ghi vắng `T = 60` giây chuẩn máy chủ:** Giao diện quầy tính đồng hồ đếm ngược dựa trên độ lệch thời gian trả về từ server (`serverNow`), không tin đồng hồ máy người dùng; gọi lại (`recall`) cập nhật `last_called_at` để đặt lại mốc `T`.
- **Giữ server sống khi rớt DB giữa giao dịch (`#42`):** Trong quá trình viết test persistence (WBS 3.8), Đức Anh phát hiện nếu kết nối PostgreSQL rớt đột ngột khi client đang giữ transaction thì Node.js bị crash vì chưa bắt sự kiện `error` trên client. Nhóm đã vá ngay trong `withTransaction` để bắt lỗi sạch, rollback và loại bỏ kết nối hỏng khỏi pool.
- **Đồng bộ đăng xuất đa tab & hủy request cũ:** Lớp `http.js` dùng `AbortController` hủy các request đọc bị chậm khi đổi trang/đổi hồ sơ; các tab cùng trình duyệt nghe sự kiện `localStorage` + `visibilitychange` để tự xóa sạch dữ liệu ngay khi tài khoản đăng xuất ở tab khác.

### 5.2. Ảnh chụp trực tiếp 5 màn hình trên bản chốt `main@9fa8ff8`

Toàn bộ ảnh dưới đây chụp trực tiếp từ bản build production `main@9fa8ff8` chạy với Express API và PostgreSQL 18.6 thật (dữ liệu seed giả lập):

#### 1) Trang chủ (`/`) và Đăng nhập (`/login`)
| Trang chủ (`/`) — kiểm tra kết nối CSDL & lối vào theo vai trò | Đăng nhập (`/login`) — viền chuẩn WCAG `3,375:1` & focus rõ |
| --- | --- |
| ![Trang chủ MediQueue](docs/demo/screenshots/01-home.png) | ![Đăng nhập MediQueue](docs/demo/screenshots/02-login.png) |

#### 2) Khu vực Người bệnh (`/patient`) — Desktop 1440px & Di động 390px
| Máy tính (1440px) — 2 bước chọn hồ sơ & theo dõi/hủy phiếu | Di động (390px) — không tràn ngang |
| --- | --- |
| ![Người bệnh Desktop](docs/demo/screenshots/04-patient-waiting.png) | ![Người bệnh Mobile](docs/demo/screenshots/04b-patient-mobile.png) |

#### 3) Quầy Nhân viên (`/staff`) và Bảng Gọi số Công khai (`/board`)
| Quầy nhân viên (`/staff`) — `SessionPanel`, Quầy bận, đếm ngược `T=60s` | Bảng công khai (`/board`) — ẩn danh 100%, không có tên hay mã hồ sơ |
| --- | --- |
| ![Quầy nhân viên MediQueue](docs/demo/screenshots/03-staff-called.png) | ![Bảng công khai MediQueue](docs/demo/screenshots/05-board-live.png) |

---

## 6. Kiểm thử đa tầng, thử tải và các lỗi thật đã xử lý

### 6.1. Kết quả kiểm thử đa tầng trên bản ghép cuối `main@9fa8ff8`

Ngày 29/12/2026, sau khi ghép đủ 9 PR cuối vào `main@9fa8ff8`, nhóm chạy lại trọn bộ kiểm thử tự động trên Windows, Node.js `v26.13.1`, PostgreSQL `18.6` và Chromium headless (mỗi bộ E2E dùng riêng một DB mới tạo đã chạy `db:migrate` và `db:seed`, chạy qua Express + Vite preview thật):

| Tầng kiểm thử | Lệnh / Bộ test thực thi | Kết quả | Fail / Skip | Nội dung kiểm chứng |
| --- | --- | :---: | :---: | --- |
| **Backend (Unit + Integration)** | `server`: `npm test` (`TEST_DATABASE_URL` riêng, concurrency=4) | **371 / 371** | 0 / 0 | Auth, ma trận quyền 401/403, vòng đời phiên, idempotency, 20 request cấp số đồng thời, 16 race queue, persistence & rollback rớt DB |
| **Client (Unit + Build)** | `client`: `npm test` & `npm run build` | **31 / 31 + Build** | 0 / 0 | Validate đăng nhập, logout đa tab, `http.js`, đếm ngược `T`, polling `/board` không chồng lệnh |
| **E2E — Phiên (3 bộ)** | `session-flow` (9), `session-queue-flow` (4, T=60s), `session-recovery` (3) | **16 / 16** | 0 / 0 | Mở/ngừng/đóng phiên, chờ `T=60s` thật, phục hồi sau treo đọc/ghi 10s |
| **E2E — Quầy (3 bộ)** | `staff-flow` (15), `staff-lifecycle-flow` (11), `staff-conflict` (11) | **37 / 37** | 0 / 0 | Gọi FIFO, gọi lại/bắt đầu/hoàn tất, tranh chấp 2 cửa sổ, hồi quy logout muộn `#76` |
| **E2E — Người bệnh (3 bộ)** | `patient-flow` (5), `patient-cancel` (1, T=60s), `patient-isolation` (3) | **9 / 9** | 0 / 0 | Gửi lại `requestId`, hủy khi `STOPPED` & `T=60s` thật, đổi hồ sơ không lẫn phiếu |
| **E2E — Xác thực (1 bộ)** | `auth-logout` (8) | **8 / 8** | 0 / 0 | Hủy cookie server, tab cũ tự xóa dữ liệu khi đổi tài khoản |
| **E2E — Board & UI (3 bộ)** | `public-board-flow` (1), `sprint-2-integration` (1), `integration-ui` (9) | **11 / 11** | 0 / 0 | `/board` ẩn danh không cookie/PII, luồng 2 phiếu, WCAG ≥ 3:1, 320–1280px, mất mạng & khôi phục |
| **TỔNG CỘNG** | **Backend + Client + 13/13 bộ E2E trên `main@9fa8ff8`** | **483 / 483** | **0 / 0** | **Đạt 100%, không còn lỗi chặn hay ca bị bỏ qua** |

### 6.2. Cài sạch độc lập (WBS 2.20) và Thử tải 50 Client (WBS 3.19)

- **Cài sạch độc lập trên máy khác (PR `#49`):** Đức Anh clone mới hoàn toàn tại `f5b40d9` trên máy Windows 11 + PostgreSQL 18.6 với hai DB mới, chạy `npm ci` cả client và server, chạy migration `001–004` + seed `001` theo đúng `README.md`, đạt `336/336` backend, `31/31` client và build sạch (log tại Issue `#33` và [2-20.md](docs/testing/cases/2-20.md)).
- **Thử tải 50 client và độ trễ DB → giao diện (PR `#77`):** Kịch bản [tests/load/board.mjs](tests/load/board.mjs) chạy 50 client đọc `GET /api/v1/public/board` mỗi 3 giây trong 5 phút (300 giây), đồng thời một trình duyệt Chrome headless theo dõi 8 lần chuyển trạng thái của 2 phiếu `001`, `002`. Độ trễ hiển thị đo bằng mốc Playwright thấy DOM cập nhật trừ đi `pg_xact_commit_timestamp(xmin)` của đúng dòng PostgreSQL ([load-report.md](docs/testing/load-report.md)):

| Chỉ số đo (WBS 3.19 · `28855fc`) | Thực đo | Mục tiêu thiết kế | Nhận xét |
| --- | :---: | :---: | --- |
| Số yêu cầu `GET /api/v1/public/board` hợp lệ | **5.000 / 5.000** | 50 client × 100 vòng | Đủ 100% mẫu |
| Lỗi HTTP, timeout hoặc sai JSON | **0 (0%)** | Ghi nhận toàn bộ | Không phát sinh lỗi |
| Thời gian phản hồi `p95` | **91,02 ms** | ≤ 2.000 ms | Nhanh hơn mục tiêu ~22 lần |
| Lần `GET` chậm nhất | **293,86 ms** | Tham khảo | Ổn định |
| Độ trễ tối đa từ PG commit → hiển thị `/board` | **2.875 ms** | ≤ 5.000 ms | Đạt (đã tính cả chu kỳ poll 3s) |

*Giới hạn trung thực của phép đo:* Kết quả trên chạy trên máy cục bộ loopback IPv4 với hàng chờ nhỏ (Windows, Node 24, PostgreSQL 18.7), chưa đại diện cho môi trường mạng WAN, 50 trình duyệt đầy đủ hay tải ghi đồng thời hàng trăm phiếu mỗi giây.

### 6.3. Tổng hợp 5 lỗi thật đã phát hiện và khắc phục

| Mã PR / Issue | Lỗi phát hiện thực tế | Nguyên nhân & Cách khắc phục |
| --- | --- | --- |
| PR `#42` (3.8) | Đứt kết nối PostgreSQL giữa giao dịch làm sập API Express. | Chưa bắt sự kiện `error` trên client đang mượn từ pool. Đã gắn listener trong `withTransaction` và hủy client lỗi khỏi pool. |
| Issue `#45` (3.2) | Request đọc/ghi phiên bị treo làm khóa cứng nút trên `SessionPanel`. | Thiếu timeout từng lệnh và bước đối chiếu lại trạng thái. Đã đặt timeout 10s riêng + hủy bằng `AbortController` + tự đọc lại phiên. |
| PR `#64` (3.9) | `tickets.md` mô tả nhầm thứ tự `400` validation chạy trước `401/403`. | Chép lại đề xuất cũ chưa đối chiếu `app.js`. Chặn ở review và sửa khớp mã chạy thật (`d6ab96f`). |
| Issue `#75` / PR `#76` | Phản hồi `Gọi lại` đến muộn sau đăng xuất bắn thêm `GET /sessions/current`. | `finally` vẫn gọi `refresh()` sau khi rời màn quầy. Sửa bằng `viewVersion` ref + thêm test E2E chặn route thật. |
| Issue `#47`, `#80`, `#83` | Viền input `/login` và select `/patient` (`#8499a4`) chỉ đạt `2,97:1` (< 3:1). | Hardcode màu cũ. Đổi biến `--mq-control-border: #7a8f9a` (`#78`) và nối ở `auth.css` (`#83`), `patient.css` (`#81`) → đạt `3,375:1`. |

---

## 7. Đánh giá tổng kết và bài học rút ra

### 7.1. Kết quả hoàn thành
MediQueue đã hoàn thành trọn vẹn phạm vi đề ra qua 3 Sprint và khóa xong bản demo cuối tại `main@9fa8ff8`: chạy mượt cả 5 màn hình, bảo vệ tốt dữ liệu công khai không lộ thông tin cá nhân, xử lý sạch đồng thời/idempotency/rớt mạng và vượt qua toàn bộ `483/483` ca kiểm thử tự động đa tầng.

### 7.2. Bài học thực tế sau đồ án
- **Chốt thiết kế & hợp đồng sớm cứu cả nhóm lúc ghép code:** Việc thống nhất ERD, máy trạng thái, OpenAPI và ranh giới tệp chung trong Git ngay từ đầu giúp 7 thành viên (và công cụ AI mỗi bạn dùng) chạy cùng một nhịp, tránh cảnh tuần cuối sửa conflict xuyên đêm.
- **Đừng bao giờ bỏ qua bước tự chạy thật và review chéo:** Nhiều lỗi khó như `#42`, `#64`, `#75` hay tương phản màu `#80` đều không lộ ra khi đọc lướt code hay nghe AI trả lời, mà chỉ lòi ra khi tự chạy API/trình duyệt thật và nhờ đồng đội đọc chéo.
- **Điểm cần làm tốt hơn ở dự án sau:** Nên bật GitHub Actions CI chạy tự động backend/client test ngay từ Sprint 1 cho mọi PR thay vì chỉ chạy tay trên máy, và chốt sớm các phụ thuộc liên mô đun (như màu viền chung) để đỡ phải mở thêm nhánh sửa `r2`.

### 7.3. Hướng mở rộng tiếp theo
- Hỗ trợ nhiều quầy song song và phân luồng ưu tiên (người cao tuổi, thai sản, cấp cứu) dựa trên nền máy trạng thái và cơ chế khóa hiện tại.
- Bổ sung lấy số bằng mã QR tại kiosk sảnh và thông báo khi còn 2–3 lượt phía trước.
- Dựng trang thống kê thời gian chờ trung bình theo khung giờ từ bảng `ticket_events` và kết nối chuẩn HL7/FHIR nếu triển khai thực tế tại bệnh viện.
