# Báo cáo Tổng kết Đồ án Nhập môn Công nghệ Phần mềm — MediQueue

**Đề tài:** Hệ thống Quản lý Hàng chờ Đăng ký Ngoại trú (Outpatient Registration Queue Management System)
**Đơn vị:** Nhóm 11 — Trường Công nghệ Thông tin và Truyền thông, Đại học Bách khoa Hà Nội
**Kho mã nguồn:** `https://github.com/laian2006/MediQueue`
**Phiên bản mã nguồn kiểm chứng:** `main@9fa8ff8` (tải bản in PDF: [docs/MediQueue_Group11_Final_Report.pdf](docs/MediQueue_Group11_Final_Report.pdf))

## Mục lục

1. [Tổng quan bài toán và phân tích yêu cầu](#1-tổng-quan-bài-toán-và-phân-tích-yêu-cầu)
2. [Thiết kế kiến trúc, cơ sở dữ liệu và luồng nghiệp vụ](#2-thiết-kế-kiến-trúc-cơ-sở-dữ-liệu-và-luồng-nghiệp-vụ)
3. [Quy trình phát triển phần mềm và quản trị nhóm](#3-quy-trình-phát-triển-phần-mềm-và-quản-trị-nhóm)
4. [Quy trình sử dụng công cụ AI có kiểm duyệt](#4-quy-trình-sử-dụng-công-cụ-ai-có-kiểm-duyệt)
5. [Triển khai kỹ thuật và giao diện sản phẩm](#5-triển-khai-kỹ-thuật-và-giao-diện-sản-phẩm)
6. [Kiểm thử, đo hiệu năng và tổng hợp lỗi đã xử lý](#6-kiểm-thử-đo-hiệu-năng-và-tổng-hợp-lỗi-đã-xử-lý)
7. [Kết luận và hướng phát triển](#7-kết-luận-và-hướng-phát-triển)

---

## 1. Tổng quan bài toán và phân tích yêu cầu

### 1.1. Đặt vấn đề và mục tiêu

Tại khu vực đăng ký khám ngoại trú của bệnh viện, người bệnh hoặc người đại diện cần thực hiện lấy số thứ tự, theo dõi lượt chờ và hoàn tất thủ tục đăng ký trước khi vào phòng khám. Quá trình vận hành thủ công hoặc thiếu đồng bộ dữ liệu thường phát sinh ba vấn đề chính: người chờ không nắm được số lượt hợp lệ đứng trước mình (sau khi loại trừ các phiếu đã hủy hoặc đã gọi); thao tác lấy số hộ, gửi lặp yêu cầu khi mạng không ổn định hoặc gọi số đồng thời từ nhiều cửa sổ có thể gây trùng số hoặc gọi chồng lượt; màn hình hiển thị công khai tại sảnh nếu dùng chung dữ liệu nội bộ dễ làm lộ họ tên hoặc mã hồ sơ người bệnh.

Đồ án MediQueue được xây dựng nhằm giải quyết các yêu cầu trên trong một phạm vi cụ thể, bảo đảm tính nhất quán dữ liệu ở mức cơ sở dữ liệu, phân quyền chặt theo vai trò và hồ sơ, đồng thời có thể kiểm chứng định lượng qua bộ kiểm thử tự động.

### 1.2. Phạm vi hệ thống

Phạm vi đồ án được xác định từ giai đoạn chuẩn bị (Tuần 9) và duy trì nhất quán trong suốt ba Sprint:

| Hạng mục | Trong phạm vi triển khai | Ngoài phạm vi triển khai |
| --- | --- | --- |
| Quy mô vận hành | Một quầy đăng ký ngoại trú, một hàng chờ thông thường theo thứ tự FIFO. | Đa quầy song song, phân loại cấp cứu (triage), hàng chờ ưu tiên. |
| Dữ liệu | Tài khoản nhân viên, người đại diện và hồ sơ người bệnh giả lập (`database/seeds/001_identity.sql`). | Bệnh án điện tử (EMR), bảo hiểm y tế, thanh toán viện phí, tích hợp hệ thống HIS thực tế. |
| Nghiệp vụ | Mở/ngừng/đóng phiên; cấp số idempotent theo `requestId`; tra cứu số chờ phía trước; hủy phiếu `WAITING`; gọi, gọi lại, bắt đầu tiếp nhận, hoàn tất và ghi vắng sau thời gian chờ `T = 60` giây. | Tự động ghi vắng không qua thao tác nhân viên; đặt lịch khám theo bác sĩ. |
| Hiển thị công khai | Trang `/board` truy cập ẩn danh, cập nhật định kỳ mỗi 3 giây, cảnh báo khi mất kết nối và phục hồi khi có mạng lại. | Hệ thống phát thanh tự động, bảng LED phần cứng. |

### 1.3. Tác nhân và sơ đồ Use Case

Hệ thống phân tách ba nhóm tác nhân với phạm vi quyền hạn độc lập: người bệnh/người đại diện (`REPRESENTATIVE`), nhân viên tiếp nhận tại quầy (`STAFF`) và người xem bảng công khai không đăng nhập.

```mermaid
flowchart LR
    REP(["Người bệnh / Người đại diện\n(rep_a, rep_b)"])
    STAFF(["Nhân viên tiếp nhận\n(staff_01)"])
    PUBLIC(["Người xem bảng công khai\n(Ẩn danh)"])

    subgraph MediQueue["Hệ thống MediQueue"]
        UC1["Đăng nhập / Đăng xuất\n(/login)"]
        UC2["Xem danh sách hồ sơ được ủy quyền\n(/patients)"]
        UC3["Lấy số & Theo dõi trạng thái phiếu\n(/patient)"]
        UC4["Hủy phiếu ở trạng thái WAITING"]
        UC5["Mở / Ngừng cấp số / Đóng phiên\n(/staff · SessionPanel)"]
        UC6["Gọi FIFO / Gọi lại / Tiếp nhận\nHoàn tất / Ghi vắng sau T=60s"]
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

### 1.4. Yêu cầu phi chức năng

| Nhóm yêu cầu | Đặc tả yêu cầu | Biện pháp thiết kế và kết quả kiểm chứng |
| --- | --- | --- |
| Bảo mật và phân quyền | Không sử dụng thông tin vai trò từ phía client; đại diện chỉ truy cập hồ sơ được ủy quyền; bảng công khai không chứa dữ liệu định danh cá nhân (PII). | Phiên đăng nhập lưu bằng cookie `HttpOnly` trên PostgreSQL (`connect-pg-simple`), kiểm tra `Origin` chống CSRF, băm mật khẩu bằng `scrypt` kèm `timingSafeEqual`. Kiểm chứng qua ma trận quyền 401/403 (WBS 2.4, 3.4) và kiểm tra cấu trúc JSON của `/api/v1/public/board`. |
| Tính nhất quán và đồng thời | Không cấp trùng số thứ tự; mỗi hồ sơ có tối đa một phiếu hoạt động trong phiên; mỗi phiên có tối đa một phiếu tại quầy; ghi nhật ký phải nguyên tử với thao tác nghiệp vụ. | Khóa dòng phiên `SELECT ... FOR UPDATE` trong `withTransaction` kết hợp bốn chỉ mục duy nhất có điều kiện (partial unique index) trong PostgreSQL. Kiểm chứng bằng bộ 20 yêu cầu cấp số đồng thời (WBS 3.7) và 16 tình huống tranh chấp hàng chờ (WBS 3.10). |
| Độ tin cậy và phục hồi | Ngắt kết nối cơ sở dữ liệu giữa giao dịch không làm dừng tiến trình API; mất mạng ở giao diện không xóa dữ liệu đang hiển thị và không báo thành công sai. | Xử lý sự kiện `error` trên DB client trong `withTransaction` (PR `#42`); đặt thời hạn 10 giây và tự đọc lại trạng thái ở `SessionPanel` (Issue `#45`); giữ snapshot cuối kèm cảnh báo và nút thử lại ở `/board`. |
| Hiệu năng và độ trễ | Đáp ứng 50 client đọc `/board` mỗi 3 giây trong 5 phút; thời gian phản hồi `p95 ≤ 2.000 ms`; độ trễ từ lúc commit cơ sở dữ liệu tới giao diện `/board ≤ 5.000 ms`. | Kết quả đo cục bộ (WBS 3.19, PR `#77`): `5.000/5.000` yêu cầu thành công (`0%` lỗi), `p95 = 91,02 ms`, độ trễ tối đa từ commit PostgreSQL tới DOM `/board` là `2.875 ms`. |
| Khả năng tiếp cận và hiển thị | Giao diện năm màn hình đồng bộ theo thiết kế chung; độ tương phản viền điều khiển đạt tối thiểu `3:1` (WCAG); hỗ trợ thao tác bàn phím và không tràn ngang khi phóng to 200%. | Sử dụng biến dùng chung `--mq-control-border: #7a8f9a` (PR `#78`, `#81`, `#83`) đạt `3,375:1` trên nền trắng; kiểm thử tự động `integration-ui.spec.js` đạt `9/9` tại các độ rộng 1280, 640, 390, 320 CSS px và mức phóng 200%. |

### 1.5. Ma trận truy vết yêu cầu (Requirements Traceability Matrix)

| Nhóm yêu cầu | Mã WBS | Mô đun và tuyến API / Giao diện | Kiểm thử xác minh trên `main@9fa8ff8` | Trạng thái |
| --- | --- | --- | --- | --- |
| Xác thực và quyền hồ sơ (`AUTH`, `PAT`) | 1.4, 1.5, 2.4, 2.5, 3.4, 3.5 | `server/src/modules/auth/`, `patients/`, `LoginPage.jsx` (`POST /auth/login`, `/logout`, `GET /patients`) | `server/tests/integration/` (ma trận 401/403), `tests/e2e/auth-logout.spec.js` (`8/8`) | Đạt |
| Quản lý phiên đăng ký (`SES`) | 1.1, 1.2, 2.1, 2.2, 3.1, 3.2 | `server/src/modules/sessions/`, `SessionPanel.jsx` (`POST /sessions`, `/stop`, `/close`, `GET /sessions/current`) | `session-flow` (`9/9`), `session-queue-flow` (`4/4`, T=60s), `session-recovery` (`3/3`) | Đạt |
| Cấp số và tra cứu phiếu (`TIC`) | 1.7, 1.8, 2.7, 2.8, 3.7, 3.8 | `server/src/modules/tickets/` (`POST /tickets`, `GET /tickets/active`, `GET /tickets/:id`) | `ticket-concurrency.test.js` (20 yêu cầu), `ticket-persistence.test.js`, `patient-flow` (`5/5`) | Đạt |
| Giao diện người bệnh và hủy phiếu (`CANCEL`) | 1.13, 1.14, 2.13, 2.14, 3.13, 3.14 | `ticket-cancel.service.js`, `PatientPage.jsx` (`POST /tickets/:id/cancel`) | `patient-cancel` (`1/1`, T=60s), `patient-isolation` (`3/3`), PR `#81` | Đạt |
| Quy tắc FIFO và vận hành quầy (`QUE`) | 1.10, 1.11, 1.16, 1.17, 2.10, 2.11, 2.16, 2.17, 3.10, 3.16, 3.17 | `server/src/modules/queue/`, `StaffPage.jsx` (`/queue/call-next`, `/recall`, `/start`, `/complete`, `/no-show`) | `queue-concurrency` (16 tình huống race), `staff-flow` (`15/15`), `staff-lifecycle-flow` (`11/11`), `staff-conflict` (`11/11`) | Đạt |
| Bảng công khai, nhật ký và thử tải (`BRD`, `AUD`) | 1.19, 1.20, 2.19, 2.20, 3.19, 3.20 | `public-board/`, `audit/append-ticket-event.js`, `BoardPage.jsx` (`GET /public/board`) | `public-board-flow` (`1/1`), `sprint-2-integration` (`1/1`), `integration-ui` (`9/9`), `tests/load/board.mjs` | Đạt |

---

## 2. Thiết kế kiến trúc, cơ sở dữ liệu và luồng nghiệp vụ

### 2.1. Kiến trúc ba tầng và quan hệ giữa các mô đun

MediQueue sử dụng kiến trúc ba tầng gồm tầng giao diện React + Vite (`client/src`, 51 tệp), tầng dịch vụ REST API Express 5 (`server/src`, 77 tệp) và tầng cơ sở dữ liệu PostgreSQL 18 (`database/migrations`, 4 tệp SQL có checksum). Tầng máy chủ chỉ sử dụng bốn thư viện phụ thuộc trực tiếp (`express`, `express-session`, `connect-pg-simple`, `pg`) và khóa phiên bản qua `package-lock.json` nhằm bảo đảm tính tái lập khi cài đặt bằng `npm ci`.

Hệ thống được tổ chức theo hướng kết dính nội bộ cao và giảm phụ thuộc chéo (high cohesion, low coupling). Mỗi mô đun nghiệp vụ ở backend tách thành ba lớp `routes` (tiếp nhận và kiểm tra HTTP), `service` (quy tắc nghiệp vụ và điều phối giao dịch) và `repository` (truy vấn SQL tham số hóa). Các phụ thuộc dùng chung như `pool`, `withTransaction`, `patientAccess` và `appendTicketEvent` được truyền vào qua hàm factory tại `server/src/app/routes.js`, cho phép kiểm thử đơn vị độc lập với cơ sở dữ liệu. Ở phía giao diện, `StaffPage.jsx` nhúng trực tiếp thành phần `SessionPanel.jsx` của mô đun `sessions` thay vì viết lặp logic quản lý phiên.

```mermaid
flowchart TB
    subgraph Client["Tầng giao diện — React + Vite (client/src)"]
        LoginUI["LoginPage\n(auth)"]
        PatientUI["PatientPage\n(patient)"]
        StaffUI["StaffPage\n(staff)"]
        SessionUI["SessionPanel\n(sessions)"]
        BoardUI["BoardPage\n(public-board)"]
        HttpClient["shared/api/http.js + shared/styles/tokens.css"]
        StaffUI -->|nhúng thành phần| SessionUI
        LoginUI & PatientUI & StaffUI & SessionUI & BoardUI --> HttpClient
    end

    subgraph Server["Tầng dịch vụ — Express 5 API v1 (server/src)"]
        MW["app.js: Cache-Control: no-store → Origin → express.json(32kb) → Session PG"]
        AuthMod["auth & patients\n(authenticate · requireStaff · requireRepresentative · patientAccess)"]
        SesMod["sessions\n(mở · ngừng · đóng)"]
        TicMod["tickets\n(issue · query · cancel)"]
        QueMod["queue\n(rules FIFO · call-next · recall · start · complete · no-show)"]
        BrdMod["public-board\n(DTO ẩn danh)"]
        SharedDB["shared/db/transaction.js + audit/append-ticket-event.js"]

        MW --> AuthMod
        MW --> SesMod & TicMod & QueMod & BrdMod
        TicMod -->|kiểm tra quyền hồ sơ| AuthMod
        SesMod & TicMod & QueMod -->|giao dịch & nhật ký| SharedDB
    end

    subgraph DB["Tầng dữ liệu — PostgreSQL 18"]
        PG[("users · patient_profiles · patient_access\nqueue_sessions · tickets · ticket_events · auth_sessions")]
    end

    HttpClient -->|"Vite proxy /api → :3000\nREST JSON + Cookie HttpOnly"| MW
    SharedDB & AuthMod & BrdMod -->|"SQL tham số hóa"| PG
```

Chuỗi xử lý middleware tại `server/src/app/app.js` được thực thi theo thứ tự cố định: gán header `Cache-Control: no-store`, kiểm tra `Origin` trùng `CLIENT_ORIGIN`, phân tích thân JSON (`express.json({ limit: '32kb' })`), nạp phiên từ bảng `auth_sessions`, sau đó mới đi vào các tuyến API con có `authenticate` (trả `401`), kiểm tra vai trò `requireStaff`/`requireRepresentative` (trả `403`), kiểm tra tính hợp lệ của tham số (trả `400`), kiểm tra quyền `PatientAccess` (trả `403`) và thực thi nghiệp vụ.

### 2.2. Lược đồ cơ sở dữ liệu (ERD) và các ràng buộc toàn vẹn

Cơ sở dữ liệu gồm bốn tệp migration áp dụng tuần tự trong giao dịch (`001_identity.sql`, `002_sessions.sql`, `003_tickets.sql`, `004_ticket_events.sql`), tạo sáu bảng nghiệp vụ chính cùng bảng hạ tầng `auth_sessions` của `connect-pg-simple`.

```mermaid
erDiagram
    users ||--o{ patient_access : "được ủy quyền"
    patient_profiles ||--o{ patient_access : "thuộc hồ sơ"
    users ||--o{ queue_sessions : "mở / ngừng / đóng"
    queue_sessions ||--o{ tickets : "chứa phiếu"
    patient_profiles ||--o{ tickets : "của người bệnh"
    users ||--o{ tickets : "cấp bởi (issued_by)"
    tickets ||--o{ ticket_events : "ghi lịch sử"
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

Các bất biến nghiệp vụ được cưỡng chế trực tiếp tại PostgreSQL để không phụ thuộc hoàn toàn vào kiểm tra ở tầng ứng dụng:

1. `uq_queue_sessions_single_active` trên biểu thức hằng `((1)) WHERE status IN ('OPEN', 'STOPPED')`: bảo đảm toàn hệ thống chỉ có tối đa một phiên chưa đóng tại cùng thời điểm (sử dụng khóa hằng `(1)` thay vì `UNIQUE(status)` để ngăn trường hợp tồn tại đồng thời một phiên `OPEN` và một phiên `STOPPED`).
2. `uq_tickets_active_patient` trên `(session_id, patient_id) WHERE status IN ('WAITING', 'CALLED', 'REGISTERING')`: mỗi hồ sơ chỉ có tối đa một phiếu đang hoạt động trong một phiên, không phụ thuộc người đại diện gửi yêu cầu.
3. `uq_tickets_counter_slot` trên `(session_id) WHERE status IN ('CALLED', 'REGISTERING')`: mỗi phiên chỉ có tối đa một phiếu chiếm quầy tiếp nhận.
4. `uq_tickets_session_number` trên `(session_id, number)` và `uq_tickets_request` trên `(issued_by_user_id, request_id)`: số thứ tự được cấp tăng dần từ `queue_sessions.last_issued_number` sau khi khóa hàng phiên bằng `FOR UPDATE` (không đếm từ số dòng hiện có và không tái sử dụng số); khóa `(issued_by_user_id, request_id)` bảo đảm gửi lại cùng yêu cầu sẽ trả lại phiếu cũ.

Bảng `ticket_events` thiết kế theo nguyên tắc chỉ thêm mới (append-only, không có `UPDATE`/`DELETE` và không đặt `ON DELETE CASCADE`), sử dụng `clock_timestamp()` và được ghi trên cùng kết nối giao dịch với thao tác chính.

### 2.3. Máy trạng thái phiếu và vòng đời phiên

Các quy tắc chuyển trạng thái được tập trung trong `server/src/modules/queue/queue.rules.js`. Phiếu chỉ chuyển theo một chiều và không cho phép chuyển ra khỏi ba trạng thái kết thúc (`COMPLETED`, `CANCELLED`, `NO_SHOW`).

```mermaid
stateDiagram-v2
    [*] --> WAITING : POST /tickets [phiên OPEN]
    WAITING --> CANCELLED : POST /tickets/:id/cancel [đại diện có quyền]
    WAITING --> CALLED : POST /queue/call-next [quầy rảnh · FIFO]
    CALLED --> CALLED : POST /queue/tickets/:id/recall [đặt lại mốc T]
    CALLED --> NO_SHOW : POST /queue/tickets/:id/no-show [elapsed >= T=60s]
    CALLED --> REGISTERING : POST /queue/tickets/:id/start
    REGISTERING --> COMPLETED : POST /queue/tickets/:id/complete
    COMPLETED --> [*]
    CANCELLED --> [*]
    NO_SHOW --> [*]
```

Vòng đời phiên đăng ký (`QueueSession`) đi từ `OPEN` sang `STOPPED` và kết thúc ở `CLOSED`:

```mermaid
stateDiagram-v2
    [*] --> OPEN : POST /sessions [chưa có phiên OPEN/STOPPED]
    OPEN --> STOPPED : POST /sessions/:id/stop [ngừng cấp mới, vẫn xử lý phiếu cũ]
    STOPPED --> CLOSED : POST /sessions/:id/close [không còn phiếu hoạt động]
    CLOSED --> [*]
```

### 2.4. Sơ đồ tuần tự luồng đăng ký và tiếp nhận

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
    API->>PG: BEGIN · SELECT session FOR UPDATE · tăng last_issued_number · INSERT ticket + ISSUED event · COMMIT
    API-->>Rep: 201 Ticket #001 (WAITING)

    Board->>API: GET /api/v1/public/board (định kỳ 3 giây, không cookie)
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

## 3. Quy trình phát triển phần mềm và quản trị nhóm

### 3.1. Mô hình phát triển tăng trưởng 3 Sprint

Do bảy thành viên phát triển đồng thời các mô đun có phụ thuộc chéo (giao diện người bệnh phụ thuộc API cấp phiếu; giao diện quầy phụ thuộc API hàng chờ và thành phần `SessionPanel`), nhóm áp dụng mô hình phát triển tăng trưởng theo ba Sprint với 63 công việc WBS ([docs/planning/task-map.md](docs/planning/task-map.md)), quản lý rõ ràng hai loại phụ thuộc FS (Finish-to-Start) và FF (Finish-to-Finish). Cuối mỗi Sprint đều có phiên bản tích hợp chạy thật trên PostgreSQL.

- **Sprint 1 (Xây dựng khung chung và luồng cơ bản):** Hoàn thiện tài liệu thiết kế chung v1.0, lược đồ ERD, máy trạng thái và đặc tả OpenAPI trước khi lập trình; xây dựng khung React/Express/PostgreSQL (WBS 1.19), bốn tệp migration, dữ liệu seed, đăng nhập, mở phiên, cấp số, gọi số FIFO cơ bản và bảng công khai `/board` (WBS 1.20).
- **Sprint 2 (Hoàn thiện vòng đời và xử lý ngoại lệ):** Triển khai ngừng/đóng phiên, gọi lại, bắt đầu tiếp nhận, hoàn tất, ghi vắng sau thời gian `T`, hủy phiếu `WAITING`, gửi lại idempotent theo `requestId`, phân quyền đa đại diện (`rep_a`, `rep_b`), đồng bộ đăng xuất giữa các tab và cài sạch độc lập trên máy khác (WBS 2.20, PR `#49`).
- **Sprint 3 (Kiểm thử đồng thời, hiệu năng, chuẩn hóa giao diện và nghiệm thu):** Bổ sung kiểm thử 20 yêu cầu cấp số đồng thời và 16 tình huống tranh chấp hàng chờ; xử lý sự cố ngắt kết nối cơ sở dữ liệu giữa giao dịch (PR `#42`); chuẩn hóa giao diện năm màn hình đạt độ tương phản viền WCAG ≥ 3:1 (PR `#78`, `#81`, `#83`); khắc phục lỗi phản hồi muộn sau đăng xuất (PR `#76`) và lỗi treo yêu cầu phiên (Issue `#45`); thực hiện thử tải 50 client (PR `#77`) và kiểm chứng toàn bộ trên một commit thống nhất `main@9fa8ff8`.

### 3.2. Phân công sở hữu và thống kê đóng góp từ lịch sử Git/GitHub

Bảng dưới đây tổng hợp phân công phụ trách và số liệu thực tế trích từ `git shortlog -sn main` và `gh pr list --state merged` (tổng cộng 65 Pull Requests đã được duyệt và ghép vào nhánh `main`). Báo cáo không sử dụng số giờ kế hoạch dự kiến làm thước đo khối lượng hoàn thành.

| Vai trò | Thành viên (MSSV · GitHub) | Phân hệ phụ trách | Ghi nhận thực tế trên GitHub / `main` | Đầu ra kỹ thuật chính |
| --- | --- | --- | --- | --- |
| Leader | Lại Quốc Bình An (`202417090` · `laian2006`) | Kiến trúc, điều phối, `sessions` | 80 commits trên `main` · ghép 65 PR | `002_sessions.sql`, API/UI phiên, sửa lỗi `#45`, hồ sơ Sprint 1–3 |
| TV1 | Lê Gia Hưng (`202417131` · `ynud2502`) | `auth`, `patients`, `LoginPage` | 14 PR merged · 16 commits | `001_identity.sql`, `authenticate`, ma trận 401/403, logout đa tab, `#83`, `#84` |
| TV2 | Lê Đức Anh (`202417095` · `lddasiucute`) | `tickets` và đồng thời | 9 PR merged · 14 commits | `003`/`004` SQL, `requestId` idempotent, test 20 yêu cầu đồng thời, sửa lỗi `#42`, cài sạch 2.20 |
| TV3 | Hồ Sỹ Hoàng Anh (`202417092` · `hohoanganh2605`) | `queue` (FIFO và tiếp nhận) | 7 PR merged · 33 commits | `queue.rules.js`, API gọi/gọi lại/tiếp nhận/vắng, 16 kiểm thử tranh chấp (`#70`, `#71`) |
| TV4 | Đặng Thành Đạt (`202417106` · `Datdang06`) | `PatientPage` và hủy phiếu | 11 PR merged · 13 commits | Giao diện `/patient` responsive, `cancelWaiting`, 3 bộ E2E người bệnh, `#81`, `#82` |
| TV5 | Trần Quang Trung (`202417209` · `trunglaca89`) | `StaffPage` (vận hành quầy) | 14 PR merged · 16 commits | Giao diện `/staff`, đếm ngược T, 3 bộ E2E Chrome/Edge, sửa lỗi `#76` |
| TV6 | Phan Trung Trực (`202417208` · `phantt194`) | Khung chung, `audit`, `/board`, tải & demo | 10 PR merged · 13 commits | Khung app, `withTransaction`, `appendTicketEvent`, `/board`, đo tải `#77`, gói demo `#78` |

### 3.3. Quản lý cấu hình phần mềm (SCM) và quy trình review chéo

Quy trình quản lý mã nguồn và kiểm duyệt được quy định tại [CONTRIBUTING.md](CONTRIBUTING.md):

- **Quy ước nhánh và bảo vệ nhánh chính:** Mọi thay đổi được thực hiện trên nhánh `task/<WBS>` hoặc `bug/<Issue>` và hợp nhất qua Pull Request; nhánh `main` được bảo vệ bởi GitHub Ruleset `Protect-main` (chặn xóa nhánh và chặn force-push). Sau khi hoàn tất hợp nhất và nghiệm thu cuối kỳ, các nhánh tính năng cũ đã được dọn gọn trên remote, trong khi toàn bộ 65 Pull Requests cùng lịch sử tên nhánh gốc và nhận xét review vẫn được lưu trữ nguyên vẹn trên GitHub.
- **Phân quyền điều phối tệp dùng chung:** `routes.js`, `transaction.js`, `package.json` và `tokens.css` do TV6 điều phối; `authenticate.js` và cơ chế xác thực trong `http.js` do TV1 phụ trách; thiết kế chung và `openapi.yaml` do Leader quản lý. Cơ chế này giúp chín Pull Requests đợt hoàn thiện cuối kỳ (`#49`, `#64`, `#76`–`#79`, `#81`–`#83`) cùng PR `#84` hợp nhất vào `main` mà không phát sinh xung đột tệp.
- **Vòng review chéo bảy thành viên:** Phân công cố định theo chu trình `Trực → An → Hưng → Đức Anh → Hoàng Anh → Đạt → Trung → Trực` (người đứng trước review Pull Request của người đứng sau). Điều kiện nghiệm thu (Definition of Done) yêu cầu đạt tiêu chí chấp nhận (AC), có log kiểm thử thực thi trên hạ tầng thật gắn với commit SHA cụ thể trong `docs/testing/evidence/`, được review chéo và không còn lỗi chặn hay lộ dữ liệu cá nhân.

---

## 4. Quy trình sử dụng công cụ AI có kiểm duyệt

### 4.1. Nguyên tắc tích hợp công cụ AI trong nhóm

Trong quá trình thực hiện đồ án, các thành viên có sử dụng công cụ AI hỗ trợ lập trình và kiểm thử (ChatGPT, Codex, trợ lý dòng lệnh). Nhằm tránh tình trạng mỗi thành viên sinh mã lệch chuẩn thiết kế, phụ thuộc vào mock che khuất lỗi thực tế hoặc để công cụ tự ý đẩy mã và bình luận mà thiếu kiểm tra, nhóm thiết lập nguyên tắc phân tách trách nhiệm rõ ràng: công cụ AI chỉ đóng vai trò hỗ trợ tăng tốc dưới sự kiểm soát của từng thành viên, còn thiết kế hệ thống, kiểm chứng thực nghiệm trên PostgreSQL/trình duyệt thật và quyết định phê duyệt Pull Request do con người trực tiếp chịu trách nhiệm.

### 4.2. Cơ chế đồng bộ bảy thành viên và cổng kiểm duyệt

Quy trình phối hợp cùng công cụ AI gồm ba lớp kiểm soát chính:

1. **Thống nhất nguồn ngữ cảnh trong kho Git:** Toàn bộ đặc tả chuẩn gồm [shared-design-v1.0.md](docs/architecture/shared-design-v1.0.md), [openapi.yaml](docs/api/openapi.yaml), mẫu giao diện [ui-reference.html](docs/design/ui-reference.html) / [ui-reference.css](docs/design/ui-reference.css), [CONTRIBUTING.md](CONTRIBUTING.md) và [task-map.md](docs/planning/task-map.md) được phiên bản hóa trong repo trước khi lập trình. Khi làm việc với AI, các thành viên tham chiếu trực tiếp các tệp chuẩn trên checkout hiện tại để bảo đảm thống nhất về tên trạng thái, cấu trúc phản hồi `{data}` / `{error: {code, message}}` và hệ thống biến màu `--mq-*`.
2. **Phân định phạm vi công việc giữa AI và thành viên:**

| Công đoạn | Phạm vi hỗ trợ của công cụ AI | Trách nhiệm bắt buộc của thành viên |
| --- | --- | --- |
| Thiết kế và phân tích | Rà soát mâu thuẫn giữa các yêu cầu, kiểm tra trường hợp biên của máy trạng thái. | Quyết định phạm vi hệ thống, lược đồ dữ liệu, cơ chế khóa `FOR UPDATE` và phân ranh giới sáu mô đun. |
| Lập trình và giao diện | Gợi ý mã khung theo hợp đồng có sẵn, hỗ trợ đối chiếu diff CSS trên năm màn hình. | Đọc hiểu toàn bộ `git diff`, bảo đảm tuân thủ quyền sở hữu tệp chung và không thêm thư viện ngoài quy ước. |
| Kiểm thử và đo lường | Hỗ trợ xây dựng kịch bản Playwright E2E, ma trận quyền 401/403 và script đo độ tương phản màu. | Tự chạy kiểm thử trên PostgreSQL 18 và trình duyệt thật trên máy cá nhân, đối chiếu kết quả và lưu log TAP gốc. |
| Review và nghiệm thu | Hỗ trợ rà soát diff lớn và đối chiếu sự nhất quán giữa tài liệu và mã nguồn. | Tái hiện lỗi thực tế, đưa ra nhận xét `Request changes` hoặc `Approve` trên Pull Request và quyết định hợp nhất vào `main`. |

3. **Cổng kiểm duyệt trước khi hợp nhất:** Mọi thay đổi có sự hỗ trợ của AI đều phải qua bốn bước kiểm tra: kiểm soát phạm vi bằng `git diff` và `git diff --check`; chạy kiểm thử thực tế với PostgreSQL 18 và bản build client thật; lưu bằng chứng TAP/ảnh chụp kèm chính xác commit SHA vào `docs/testing/evidence/<WBS>/` (phần chưa thực thi phải ghi rõ là chưa chạy); mở Pull Request trên nhánh riêng để thành viên khác review độc lập và ghi nhận minh bạch các phần có trợ lý AI hỗ trợ (như thể hiện trong PR `#76`, `#78`, `#79`, `#82`).

### 4.3. Các trường hợp thực tế cổng kiểm duyệt phát hiện sai sót

Hiệu quả của quy trình kiểm duyệt được ghi nhận qua ba trường hợp cụ thể trong lịch sử Pull Request và Issue của dự án:

- **Trường hợp 1 — PR `#64` (`task/3.9`):** Phiên bản đầu của tài liệu `docs/requirements/tickets.md` mô tả `POST /tickets` kiểm tra lỗi đầu vào `400` trước khi kiểm tra xác thực `401`/`403` theo đề xuất ban đầu. Khi review ngày 12/12 và 14/12, Leader (`laian2006`) và TV1 (`ynud2502`) gọi thử trực tiếp vào API chạy trên PostgreSQL thật, xác nhận thân rỗng `{}` khi chưa đăng nhập trả `401 UNAUTHENTICATED`, với tài khoản `STAFF` trả `403 FORBIDDEN`, và chỉ với `REPRESENTATIVE` mới trả `400 VALIDATION_ERROR` (riêng JSON sai cú pháp bị bắt `400` ở tầng parser `express.json`). Hai reviewer đã đặt trạng thái `Request changes`, giữ nguyên mã đang chạy đúng và yêu cầu sửa lại tài liệu khớp thực tế tại commit `d6ab96f` trước khi hợp nhất.
- **Trường hợp 2 — Issue `#75` và PR `#76` (`bug/75`):** Khi kiểm thử chéo luồng đăng xuất tại quầy, nhóm phát hiện nếu phản hồi `200` của thao tác `Gọi lại` đến sau thời điểm nhân viên đã đăng xuất về `/login`, khối `finally` của `StaffPage` vẫn gọi `refresh()` làm phát sinh thêm một yêu cầu `GET /api/v1/sessions/current`. TV5 đã khắc phục bằng tham chiếu `viewVersion` và bổ sung ca kiểm thử Playwright giữ phản hồi `/recall` thật. TV4 kiểm chứng độc lập trên cả Chrome 159 và Edge 159 (`46/46` E2E trên mỗi trình duyệt), xác nhận trên `main` cũ phát sinh đúng một `GET` thừa và bằng `0` sau khi sửa.
- **Trường hợp 3 — Issue `#47`, `#80` và ba PR `#78`, `#81`, `#83`:** Kết quả đo computed style trên trình duyệt chỉ ra màu viền `#8499a4` chỉ đạt tỷ lệ tương phản `2,969:1` trên nền trắng (thấp hơn ngưỡng `3:1` của WCAG). Leader đã chốt mã màu `--mq-control-border: #7a8f9a` (`3,375:1` trên trắng) và tách công việc thành ba Pull Requests theo đúng quyền sở hữu tệp: TV6 cập nhật biến gốc trong `tokens.css` (`#78`), TV1 nối input đăng nhập trong `auth.css` (`#83`), TV4 nối phần chọn hồ sơ và nút thử lại trong `patient.css` (`#81`). Sau khi hợp nhất đồng bộ, bộ kiểm thử tự động `integration-ui.spec.js` đạt `9/9`.

### 4.4. Ghi nhận ngoại lệ trong giai đoạn chốt bản demo (29/12/2026)

Nhằm bảo đảm tính trung thực tuyệt đối với lịch sử GitHub, báo cáo ghi nhận hai ngoại lệ ở giai đoạn hoàn tất trước hạn thuyết trình: thứ nhất, với PR `#81` và `#82` của TV4, do sát hạn chưa có lượt review của TV3 theo vòng phân công ban đầu, Leader đã trực tiếp kiểm tra diff, đối chiếu log kiểm thử và phê duyệt hợp nhất (có ghi nhận công khai trên PR và [docs/sprints/sprint-3.md](docs/sprints/sprint-3.md)); thứ hai, các thao tác hợp nhất hàng loạt và cập nhật tài liệu chốt trạng thái cuối cùng (`a41349b`, `2e1339d`, `ae8e4c3`, `a230648`) được thực hiện bằng công cụ CLI sau khi Leader đã xem xét báo cáo rà soát chi tiết và phê duyệt từng hạng mục.

---

## 5. Triển khai kỹ thuật và giao diện sản phẩm

### 5.1. Các cơ chế kỹ thuật trọng tâm

- **Kiểm soát đồng thời bằng khóa hàng phiên:** Các thao tác cấp số, gọi số, ngừng và đóng phiên đều thực hiện trong `withTransaction` (`server/src/shared/db/transaction.js`) và khóa hàng phiên hiện hành bằng `SELECT ... FOR UPDATE` trước khi đọc hoặc cập nhật bảng `tickets`.
- **Cơ chế idempotency theo `requestId`:** Dịch vụ `ticket-issue.service.js` tra cứu khóa `(issued_by_user_id, request_id)` cả trước và trong giao dịch. Yêu cầu gửi lại khớp hồ sơ và phiên trả về đúng phiếu hiện có; yêu cầu dùng lại khóa cho hồ sơ hoặc phiên khác bị từ chối bằng mã `409 IDEMPOTENCY_CONFLICT`.
- **Tính thời gian ghi vắng theo đồng hồ máy chủ và an toàn kết nối DB:** Giao diện quầy tính thời gian đếm ngược `T = 60` giây theo độ lệch đồng hồ máy chủ (`serverNow`); thao tác gọi lại cập nhật `last_called_at` để tính lại `T`. Trong `withTransaction`, sự kiện `error` của client đang mượn từ pool được lắng nghe và xử lý để loại bỏ kết nối hỏng, ngăn lỗi sập tiến trình Express khi cơ sở dữ liệu ngắt kết nối đột ngột (PR `#42`).
- **Quản lý vòng đời yêu cầu ở phía client:** Lớp `http.js` hỗ trợ `AbortSignal` nhằm hủy các yêu cầu đọc cũ khi người dùng đổi trang hoặc chuyển hồ sơ; cơ chế lắng nghe sự kiện `storage` kết hợp `visibilitychange` bảo đảm khi một tab đăng xuất hoặc đổi tài khoản, các tab cùng trình duyệt lập tức xóa dữ liệu phiên cũ.

### 5.2. Giao diện năm màn hình thực tế trên bản chốt `main@9fa8ff8`

Các hình ảnh dưới đây được chụp trực tiếp từ bản build production `main@9fa8ff8` chạy cùng Express API và PostgreSQL 18.6 thật với dữ liệu seed giả lập.

| Trang chủ (`/`) — trạng thái kết nối CSDL và lối vào theo vai trò | Đăng nhập (`/login`) — viền chuẩn WCAG `3,375:1` và focus ring |
| --- | --- |
| ![Trang chủ MediQueue](docs/demo/screenshots/01-home.png) | ![Đăng nhập MediQueue](docs/demo/screenshots/02-login.png) |

| Khu vực người bệnh (`/patient`, 1440px) — chọn hồ sơ và theo dõi/hủy phiếu | Khu vực người bệnh (`/patient`, 390px) — hiển thị di động |
| --- | --- |
| ![Người bệnh Desktop](docs/demo/screenshots/04-patient-waiting.png) | ![Người bệnh Mobile](docs/demo/screenshots/04b-patient-mobile.png) |

| Quầy nhân viên (`/staff`) — `SessionPanel`, quầy bận và đếm ngược `T=60s` | Bảng gọi số công khai (`/board`) — hiển thị ẩn danh, không có PII |
| --- | --- |
| ![Quầy nhân viên MediQueue](docs/demo/screenshots/03-staff-called.png) | ![Bảng công khai MediQueue](docs/demo/screenshots/05-board-live.png) |

---

## 6. Kiểm thử, đo hiệu năng và tổng hợp lỗi đã xử lý

### 6.1. Kết quả kiểm thử đa tầng trên `main@9fa8ff8`

Ngày 29/12/2026, sau khi hợp nhất đầy đủ các Pull Requests hoàn thiện vào `main@9fa8ff8`, toàn bộ hệ thống kiểm thử tự động đã được thực thi trên môi trường Windows, Node.js `v26.13.1`, PostgreSQL `18.6` và Chromium headless. Mỗi bộ kiểm thử E2E sử dụng một cơ sở dữ liệu PostgreSQL tạo mới, đã chạy đầy đủ migration `001–004` và seed `001`, kết nối qua Express API và Vite preview.

| Tầng kiểm thử | Phạm vi / Bộ đặc tả thực thi | Số ca đạt | Fail / Skip | Nội dung kiểm chứng |
| --- | --- | :---: | :---: | --- |
| Backend (Unit + Integration) | `server`: `npm test` (`TEST_DATABASE_URL` riêng, `concurrency=4`) | **371 / 371** | 0 / 0 | Xác thực, ma trận quyền 401/403, vòng đời phiên, idempotency, 20 yêu cầu cấp số đồng thời, 16 race hàng chờ, rollback khi ngắt DB |
| Client (Unit + Prod Build) | `client`: `npm test` và `npm run build` | **31 / 31 + Build** | 0 / 0 | Kiểm tra form đăng nhập, đồng bộ đăng xuất đa tab, `http.js`, đếm ngược `T`, polling `/board` không chồng lệnh |
| E2E — Phiên (3 bộ) | `session-flow` (9), `session-queue-flow` (4, T=60s), `session-recovery` (3) | **16 / 16** | 0 / 0 | Mở/ngừng/đóng phiên, chờ `T = 60` giây thật, phục hồi khi yêu cầu đọc/ghi bị treo |
| E2E — Quầy nhân viên (3 bộ) | `staff-flow` (15), `staff-lifecycle-flow` (11), `staff-conflict` (11) | **37 / 37** | 0 / 0 | Gọi FIFO, gọi lại/bắt đầu/hoàn tất, tranh chấp hai cửa sổ, ca hồi quy phản hồi muộn `#76` |
| E2E — Người bệnh (3 bộ) | `patient-flow` (5), `patient-cancel` (1, T=60s), `patient-isolation` (3) | **9 / 9** | 0 / 0 | Gửi lại `requestId`, hủy trong `STOPPED` và ghi vắng `T = 60` giây thật, cách ly dữ liệu khi đổi hồ sơ |
| E2E — Xác thực (1 bộ) | `auth-logout` (8) | **8 / 8** | 0 / 0 | Hủy cookie trên máy chủ, xóa dữ liệu tại các tab khác khi đổi tài khoản |
| E2E — Bảng và giao diện (3 bộ) | `public-board-flow` (1), `sprint-2-integration` (1), `integration-ui` (9) | **11 / 11** | 0 / 0 | `/board` ẩn danh không cookie/PII, luồng hai phiếu, WCAG ≥ 3:1, `320–1280px`, mất mạng và khôi phục |
| **Tổng cộng** | **Backend + Client + 13/13 bộ E2E trên `main@9fa8ff8`** | **483 / 483** | **0 / 0** | **Đạt 100%, không còn lỗi chặn hoặc ca bị bỏ qua** |

### 6.2. Kiểm chứng cài sạch độc lập và thử tải 50 client

- **Cài sạch độc lập (WBS 2.20, PR `#49`):** TV2 thực hiện clone mới tại baseline `f5b40d9` trên Windows 11 và PostgreSQL 18.6 với hai cơ sở dữ liệu trống riêng, chạy `npm ci` cho cả client và server, áp dụng migration `001–004` và seed `001` theo hướng dẫn tại `README.md`, đạt `336/336` backend, `31/31` client và build thành công (bằng chứng tại Issue `#33` và [docs/testing/cases/2-20.md](docs/testing/cases/2-20.md)).
- **Thử tải 50 client và độ trễ DB tới giao diện (WBS 3.19, PR `#77`):** Kịch bản [tests/load/board.mjs](tests/load/board.mjs) chạy đồng thời 50 client đọc `GET /api/v1/public/board` mỗi 3 giây trong 5 phút (300 giây) cùng một trình duyệt Chrome headless theo dõi 8 mốc chuyển trạng thái của hai phiếu `001` và `002`. Độ trễ hiển thị được tính bằng thời điểm Playwright ghi nhận thay đổi DOM trừ đi `pg_xact_commit_timestamp(xmin)` của dòng tương ứng trong PostgreSQL ([docs/testing/load-report.md](docs/testing/load-report.md)).

| Chỉ số đo (WBS 3.19 · `28855fc`) | Kết quả thực đo | Mục tiêu thiết kế | Đánh giá |
| --- | :---: | :---: | --- |
| Tổng số yêu cầu `GET /api/v1/public/board` hợp lệ | 5.000 / 5.000 | 50 client × 100 vòng | Đạt đủ 100% mẫu |
| Số lỗi HTTP, timeout hoặc sai cấu trúc JSON | 0 (0%) | Ghi nhận toàn bộ | Không phát sinh lỗi |
| Thời gian phản hồi phân vị `p95` | 91,02 ms | ≤ 2.000 ms | Đạt (thấp hơn ngưỡng khoảng 22 lần) |
| Yêu cầu `GET` có thời gian phản hồi lớn nhất | 293,86 ms | Tham khảo | Ổn định |
| Độ trễ tối đa từ PG commit tới hiển thị `/board` | 2.875 ms | ≤ 5.000 ms | Đạt (bao gồm chu kỳ polling 3 giây) |

*Giới hạn phạm vi đo:* Phép đo thực hiện trên máy cục bộ loopback IPv4 với hàng chờ nhỏ (Windows, Node 24, PostgreSQL 18.7), chưa đại diện cho môi trường mạng diện rộng (WAN), 50 trình duyệt đầy đủ hoặc tải ghi đồng thời cường độ cao.

### 6.3. Tổng hợp các lỗi thực tế đã phát hiện và khắc phục

| Mã PR / Issue | Mô tả lỗi phát hiện | Nguyên nhân và biện pháp khắc phục |
| --- | --- | --- |
| PR `#42` (WBS 3.8) | Ngắt kết nối PostgreSQL giữa giao dịch làm dừng tiến trình API Express. | Client đang mượn từ pool phát sự kiện `error` chưa được xử lý. Đã bổ sung trình lắng nghe lỗi trong `withTransaction` và loại bỏ kết nối hỏng khỏi pool. |
| Issue `#45` (WBS 3.2) | Yêu cầu đọc hoặc ghi phiên bị treo làm vô hiệu hóa kéo dài các nút thao tác trên `SessionPanel`. | Thiếu giới hạn thời gian cho từng yêu cầu và bước đối chiếu lại trạng thái. Đã áp dụng timeout 10 giây riêng, hủy bằng `AbortController` và đọc lại phiên hiện tại. |
| PR `#64` (WBS 3.9) | Tài liệu `tickets.md` ghi thứ tự kiểm tra `400` validation trước `401`/`403`. | Chưa cập nhật theo thứ tự thực tế của `app.js`. Đã chặn hợp nhất ở bước review và điều chỉnh tài liệu khớp mã nguồn tại commit `d6ab96f`. |
| Issue `#75` / PR `#76` | Phản hồi `Gọi lại` đến muộn sau khi nhân viên đăng xuất phát sinh thêm `GET /sessions/current`. | Khối `finally` vẫn gọi `refresh()` sau khi thành phần đã unmount. Đã khắc phục bằng biến tham chiếu `viewVersion` và bổ sung ca E2E hồi quy. |
| Issue `#47`, `#80`, `#83` | Viền ô nhập `/login` và ô chọn `/patient` (`#8499a4`) chỉ đạt độ tương phản `2,97:1` (`< 3:1`). | Một số tệp CSS dùng mã màu cứng cũ. Đã cập nhật `--mq-control-border: #7a8f9a` (`#78`) và nối tại `auth.css` (`#83`), `patient.css` (`#81`), đạt `3,375:1`. |

---

## 7. Kết luận và hướng phát triển

### 7.1. Kết quả đạt được

Nhóm 11 đã hoàn thành đầy đủ phạm vi kỹ thuật của ba Sprint cho hệ thống MediQueue và chốt phiên bản demo tại `main@9fa8ff8`. Sản phẩm vận hành ổn định trên năm màn hình, bảo đảm phân quyền hai tầng và ẩn danh dữ liệu bảng công khai, xử lý nhất quán các tình huống đồng thời, gửi lại và mất kết nối, đồng thời vượt qua `483/483` ca kiểm thử tự động và kịch bản thử tải 50 client không phát sinh lỗi.

### 7.2. Kinh nghiệm rút ra về quy trình Công nghệ Phần mềm

1. **Chốt hợp đồng kỹ thuật trước khi triển khai:** Việc hoàn thiện sớm lược đồ ERD, máy trạng thái, OpenAPI và thiết kế giao diện chung trong kho Git giúp bảy thành viên và công cụ hỗ trợ bám cùng một chuẩn, hạn chế tối đa xung đột khi tích hợp.
2. **Duy trì kiểm chứng thực nghiệm và review chéo:** Các lỗi phức tạp như ngắt kết nối DB giữa giao dịch (`#42`), sai lệch tài liệu middleware (`#64`), phản hồi bất đồng bộ sau đăng xuất (`#75`) và thiếu tương phản WCAG (`#80`) đều được phát hiện nhờ chạy trực tiếp trên PostgreSQL/trình duyệt thật kết hợp kiểm duyệt chéo giữa các thành viên.
3. **Điểm cần cải thiện cho dự án tiếp theo:** Thiết lập quy trình CI tự động bằng GitHub Actions để chạy toàn bộ kiểm thử ngay trên mỗi Pull Request từ Sprint 1 và chốt sớm các phụ thuộc liên mô đun (như token giao diện dùng chung) nhằm giảm số lượt chỉnh sửa bổ sung.

### 7.3. Hướng phát triển mở rộng

- Mở rộng kiến trúc hỗ trợ nhiều quầy tiếp nhận song song và phân luồng ưu tiên (người cao tuổi, thai sản, trường hợp khẩn cấp) trên nền máy trạng thái và cơ chế khóa giao dịch hiện có.
- Bổ sung chức năng lấy số qua mã QR tại kiosk sảnh và thông báo chủ động khi còn từ 2 đến 3 lượt phía trước.
- Xây dựng bảng thống kê thời gian chờ trung bình theo khung giờ từ bảng lịch sử `ticket_events` và nghiên cứu tích hợp theo chuẩn dữ liệu y tế HL7/FHIR.
