# Mô đun phiếu — Đức Anh (1.7, 1.8, 2.7, 2.8, 3.7, 3.8)

## Phạm vi đã triển khai

- Migration `database/migrations/003_tickets.sql` tạo bảng `tickets` theo ERD v1.0.
- Cấp số trong một giao dịch (1.7): khóa `queue_sessions` → kiểm tra OPEN →
  kiểm tra phiếu hoạt động → tăng `last_issued_number` → tạo WAITING → ghi
  TicketEvent `ISSUED`.
- `POST /api/v1/tickets`: chỉ REPRESENTATIVE có PatientAccess, body đúng
  `{patientId, sessionId, requestId}`. Cấp mới trả 201, gửi lại hợp lệ trả 200,
  cả hai đều là `{data: TicketView}`.
- `GET /api/v1/tickets/{ticketId}`: đọc phiếu theo id, ở mọi trạng thái.
- `GET /api/v1/tickets/active?patientId=&sessionId=`: phiếu WAITING, CALLED
  hoặc REGISTERING của hồ sơ trong phiên. Không có thì trả `200 {data: null}`.
- `TicketView = {ticket, waitingAhead}`. `ticket` có đúng 8 trường: ticketId,
  sessionId, patientId, number, status, lastCalledAt, createdAt, updatedAt.
  Thời gian là UTC ISO 8601. `waitingAhead` là số phiếu WAITING cùng phiên có
  number nhỏ hơn; null khi phiếu không WAITING. Đây không phải thời gian chờ.
- **Gửi lại (2.7):** khóa là (`issued_by_user_id` lấy từ đăng nhập, `requestId`),
  tra trên toàn bộ lịch sử phiếu, sau khi kiểm tra quyền và trước khi kiểm tra
  phiên OPEN. Cùng khóa, cùng `patientId` và `sessionId` thì trả **200** với đúng
  phiếu đã lưu ở trạng thái hiện tại, kể cả khi phiếu đã hủy/kết thúc hoặc phiên đã
  đóng; không cấp số và không ghi sự kiện. Cùng khóa nhưng khác nội dung trả 409
  `IDEMPOTENCY_CONFLICT`. Gửi lại đồng thời chỉ tạo một phiếu.
- **Đồng thời và ngừng nhận số (2.8):** cấp số, ngừng/đóng phiên (2.1), gọi và hủy
  đều khóa dòng `queue_sessions` trước rồi mới đọc/ghi `tickets`. Trạng thái OPEN
  được kiểm tra lại **sau** khi giữ khóa, nên yêu cầu nào giành khóa sau lệnh ngừng
  đều nhận 409 `INVALID_STATE` và không để lại phiếu, sự kiện hay số. Gửi lại hợp lệ
  vẫn trả phiếu cũ cả khi phiên đã ngừng. Mô đun phiếu không giữ bản trạng thái
  phiên riêng; chỉ đọc `queue_sessions.status` của An.
- **Lưu bền và rollback (3.8):**
  - Phiếu, sự kiện, bộ đếm `last_issued_number` và khóa gửi lại đều nằm trong
    PostgreSQL. Mô đun không giữ trạng thái trong bộ nhớ, nên khởi động lại API
    (không reset DB) không làm mất, đổi hay cấp lại số nào.
  - Số đã cấp không bao giờ được dùng lại, kể cả số của phiếu đã hủy.
  - Bộ đếm, phiếu và sự kiện `ISSUED` nằm trong **một** giao dịch. Giao dịch hỏng
    giữa chừng, ở bất kỳ bước nào, kể cả khi API bị kill hoặc kết nối DB bị
    ngắt, thì không để lại gì. Số chưa commit được cấp lại cho yêu cầu kế tiếp,
    `requestId` của lần hỏng vẫn dùng lại được.
  - Sửa lỗi ở 3.8: kết nối DB bị ngắt khi giao dịch đang chạy từng làm **sập
    toàn bộ API** (pg phát sự kiện `error` không có listener). `withTransaction`
    giờ gắn listener trong lúc mượn client và loại client hỏng khỏi pool; request
    đó trả 500 `INTERNAL_ERROR`, các request sau chạy bình thường. Xem
    `docs/testing/cases/3-8.md`.
- Migration `004_ticket_events.sql` đúng DDL Trực bàn giao trong
  `docs/architecture/ticket-event.md`.

## Mã lỗi

| HTTP | code | Khi nào |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | Body/query/id sai, thiếu hoặc thừa trường; body không phải JSON |
| 401 | UNAUTHENTICATED | Chưa đăng nhập |
| 403 | FORBIDDEN | STAFF; hồ sơ ngoài PatientAccess (không trả trường nào của phiếu) |
| 404 | NOT_FOUND | Không có phiên (`POST`) hoặc không có phiếu (`GET /{ticketId}`) |
| 409 | INVALID_STATE | Phiên STOPPED/CLOSED (An chốt 04/11) |
| 409 | ACTIVE_TICKET_EXISTS | Hồ sơ đã có phiếu hoạt động; `details.ticketId` là phiếu đó |
| 409 | IDEMPOTENCY_CONFLICT | Cùng người gửi dùng lại requestId với patientId hoặc sessionId khác |
| 500 | INTERNAL_ERROR | Lỗi DB/kết nối giữa giao dịch; đã rollback, gửi lại cùng `requestId` an toàn |

Body lỗi luôn là `{error: {code, message, details?}}`. Mọi phản hồi của router
đều có `Cache-Control: no-store`.

## Phân lớp và vị trí tệp

- `ticket.routes.js`: Router Express, kiểm tra JSON, mã HTTP và body.
  `/active` được khai báo trước `/:ticketId`.
- `ticket-issue.service.js`: luật cấp số và giao dịch (1.7).
- `ticket-query.service.js`: đọc phiếu, quyền theo `patient_id` của phiếu.
  Với `/active`, quyền được kiểm tra trước khi truy vấn.
- `ticket.repository.js`: SQL tham số hóa. Phiếu và `waitingAhead` lấy trong
  cùng một câu SQL.
- `ticket.dto.js`, `ticket.errors.js`: DTO, TicketView và lỗi nghiệp vụ.

## Ghép vào app chung

Router đã được gắn trong `server/src/app/routes.js` tại `/api/v1/tickets`, cùng
PR 1.8. Đoạn dưới là bản rút gọn; bản đầy đủ trong `routes.js` có thêm
`requireRepresentative` (Hưng, 2.4) và `cancelService` (Đạt, 2.13).

```js
const patientAccess = createPatientAccessService({ repository: createPatientAccessRepository(pool) });
router.use('/tickets', createTicketRouter({
  issueService: createTicketIssueService({
    db: pool, withTransaction, createRepository: createTicketRepository, patientAccess, appendTicketEvent,
  }),
  queryService: createTicketQueryService({ db: pool, createRepository: createTicketRepository, patientAccess }),
  authenticate,
}));
```

- `withTransaction(pool, fn)` và `appendTicketEvent(client, event)` là helper
  thật của Trực (1.19). Mọi bước cấp số dùng cùng client của giao dịch.
- `no-store`, kiểm tra Origin, parser JSON và error handler 500 do app chung lo.
  Router của mô đun cũng tự đặt `no-store`.
- Thiếu `authenticate` hoặc một service thì router báo lỗi ngay khi khởi tạo.
  Không có chế độ bỏ qua xác thực.

### Migration

Chạy `npm run db:migrate` trong `server/`. Runner áp dụng 001 → 002 → 003 →
004 theo thứ tự và ghi lịch sử. Không sửa 003 và 004 sau khi đã áp dụng trên
main; thay đổi sau này dùng số mới. `scaffold.test.js` giữ danh sách
`MIGRATIONS`; task nào thêm migration thì bổ sung tên tệp vào danh sách này.

## Dùng cho giao diện người bệnh (Đạt, 1.14)

- **Chọn hồ sơ:** lấy danh sách từ `GET /api/v1/patients` (Hưng, 1.5). Chỉ gửi
  `patientId` có trong danh sách này; hồ sơ khác sẽ nhận 403.
- **Lấy số:** sinh `requestId` (UUID v4) **một lần** cho mỗi lượt bấm, rồi gửi
  `{patientId, sessionId, requestId}`. Không gửi người tạo, số phiếu hay trạng
  thái. Khi thử lại cùng một lượt thì giữ nguyên cả ba trường. Thử lại
  hợp lệ nhận **200** với đúng phiếu đã cấp (lần đầu là 201); xử lý 200 và 201 như
  nhau. Phiếu trả về có thể đã ở trạng thái khác WAITING nếu đã bị hủy hoặc gọi.
  Lượt bấm mới (sau khi phiếu cũ kết thúc) phải sinh `requestId` mới.
- **409 `ACTIVE_TICKET_EXISTS`:** dùng `details.ticketId` để mở phiếu đang có,
  không báo lỗi chung chung.
- **Sau khi tải lại trang:** gọi `GET /active` cho hồ sơ đang chọn. `data: null`
  nghĩa là chưa có phiếu hoạt động.
- **Cập nhật định kỳ:** gọi `GET /{ticketId}`. Hiển thị `waitingAhead` khi phiếu
  WAITING. Khi giá trị là null, hiển thị theo trạng thái (CALLED, REGISTERING,
  COMPLETED, CANCELLED, NO_SHOW). Không tự tính vị trí ở trình duyệt.

## Dùng cho FIFO và bảng công khai

- **Hoàng Anh:**
  - Index `ix_tickets_waiting (session_id, number) WHERE status = 'WAITING'`
    phục vụ chọn số nhỏ nhất.
  - `uq_tickets_counter_slot` chặn lượt thứ hai đang CALLED/REGISTERING trong
    một phiên. Cần bạn xác nhận index này.
  - Mọi chuyển trạng thái phải giữ `uq_tickets_active_patient`.
- **Trực:** bảng công khai đọc truy vấn riêng, không tái dùng TicketView. Không
  trả patientId hay người lấy số.

## Kiểm thử và chạy lại

Trong `server/`, sau `npm ci`, cần DB test riêng có quyền tạo schema:

```bash
TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/mediqueue_test' npm test
```

Test tự tạo schema `mq_tickets_test_<UUID>` / `mq_tickets_api_<UUID>` và xóa
sau khi chạy. Thiếu `TEST_DATABASE_URL` thì test tích hợp ghi SKIP, không được
tính là đạt. Test API chạy trên `createApp` thật, đăng nhập bằng tài khoản
seed. Chuyển trạng thái phiếu và phiên trong test là SQL fixture.

Kết quả: `docs/testing/cases/1-7.md`, `1-8.md`, `2-7.md`, `2-8.md`, `3-7.md`
(cùng PR 3.7) và `3-8.md`.

- Thử tranh chấp: `server/tests/integration/ticket-concurrency.test.js` (pool 24
  kết nối; 2.8 và 3.7).
- Lưu bền và rollback: `server/tests/integration/ticket-persistence.test.js`
  (3.8). Test này chạy **API thật** (`src/app/server.js`) trong tiến trình con,
  dừng bằng SIGTERM/SIGKILL rồi khởi động lại trên cùng schema thử
  `mq_ticket_persist_<UUID>`. Cần cổng TCP trống trên `127.0.0.1`. Đặt
  `MQ_DEBUG=1` để in log của API con khi nó thoát.

## Bàn giao cho Trực (3.20)

Kiểm tra trên bản cài sạch, sau khi đã chạy `npm run db:migrate` và
`npm run db:seed`:

1. `npm test` có `TEST_DATABASE_URL` phải đạt toàn bộ, gồm
   `ticket-persistence.test.js` và `ticket-concurrency.test.js`.
2. Thử tay khi khởi động lại:
   - Đăng nhập `rep_a`, lấy vài số rồi hủy số lớn nhất.
   - Dừng API (Ctrl+C) rồi `npm start` lại, **không** chạy lại seed hay xóa DB.
   - Phiếu cũ phải còn nguyên trạng thái. Số mới tiếp nối số lớn nhất đã cấp,
     không lấp số đã hủy.
3. Trường hợp kết nối DB bị ngắt **giữa một giao dịch** đã có ca P-03 tự động
   (dùng `pg_terminate_backend`), nên không cần thử tay. Tắt và bật PostgreSQL
   khi API đang rảnh thì trước 3.8 API cũng đã không sập.
4. `withTransaction` (`server/src/shared/db/transaction.js`, tệp của Trực) đã
   được sửa ở 3.8 như mô tả trong "Phạm vi đã triển khai". Hành vi commit,
   rollback và loại client khi ROLLBACK lỗi giữ nguyên; test của audit không
   phải sửa.

## Điều kiện bàn giao và nghiệm thu

Trước khi đóng 1.7 và 1.8:
- Hưng review cả hai PR; Trực rà `routes.js` và `scaffold.test.js`.
- An merge 1.7 trước rồi tới 1.8; chạy lại `npm test` trên main.
- Đạt xác nhận đã gọi được API ở 1.14.

Không đóng task chỉ vì test tự chạy đã đạt; cần review và kiểm tra lại trên main.
