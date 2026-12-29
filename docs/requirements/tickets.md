# Yêu cầu mô đun phiếu (tickets)

WBS: 1.9, cập nhật ở 3.9. Chủ trì: Lê Đức Anh (TV2). Reviewer: Lê Gia Hưng.

Trạng thái: phần user stories/AC dưới đây được viết đầu Sprint 1, trước khi có
code. Lần cập nhật 3.9 (11/12/2026, theo main `7cf6d5a`) bổ sung mục "Trạng
thái triển khai" và chốt các câu hỏi đã có quyết định. AC giữ nguyên, không sửa
lại cho khớp với code. Tài liệu không thay thế review chéo, kiểm tra tích hợp
hay sự kiện sprint; các mục đó ghi trên Issue/PR.

## Trạng thái triển khai (cập nhật 3.9)

Mọi mục dưới đây đã có trên main. "Bằng chứng" là báo cáo kiểm thử trong
`docs/testing/cases/`, ghi môi trường và kết quả thực tế của từng lần chạy.

| Story | Task | Mã và test chính | Bằng chứng | Còn lại |
| --- | --- | --- | --- | --- |
| TIC-01 Lấy số | 1.7, 1.8 | `ticket-issue.service.js`, `tickets.test.js`, `tickets.api.test.js` | `1-7.md`, `1-8.md` | — |
| TIC-02 Một phiếu hoạt động | 1.7, 2.8, 3.7 | `uq_tickets_active_patient`; C-02 (2.8); 3.7-B, 3.7-E, 3.7-F | `1-7.md`, `2-8.md`, `3-7.md` | — |
| TIC-03 Xem theo ticketId | 1.8 | `ticket-query.service.js`, `tickets.api.test.js` | `1-8.md` | — |
| TIC-04 Phiếu đang hoạt động | 1.8 | `GET /tickets/active` | `1-8.md` | — |
| TIC-05 `waitingAhead` | 1.8 | Tính trong cùng câu SQL với phiếu | `1-8.md` | — |
| TIC-06 Gửi lại | 2.7, 3.7 | Tra khóa trước và trong giao dịch; 3.7-C, 3.7-D, 3.7-E | `2-7.md`, `3-7.md` | — |
| TIC-07 Đồng thời, ngừng nhận số, lưu bền | 2.8, 3.7, 3.8 | `ticket-concurrency.test.js`, `ticket-persistence.test.js` | `2-8.md`, `3-7.md`, `3-8.md` | Xem "Theo dõi" |

Những điểm khác hoặc chi tiết hơn so với bản phân tích ban đầu:

- Phiên không OPEN trả 409 `INVALID_STATE` (An chốt 04/11; câu hỏi 1 bên dưới).
- Ràng buộc một phiếu ở quầy (`uq_tickets_counter_slot`) đã đặt trong
  `003_tickets.sql`, không làm migration riêng.
- 3.8 tìm và sửa một lỗi ngoài mô đun phiếu nhưng ảnh hưởng tới cấp số: kết nối
  DB bị ngắt giữa giao dịch từng làm sập cả API. Bản sửa nằm ở
  `server/src/shared/db/transaction.js`, tệp của Trực (`3-8.md`).
- Lỗi DB hoặc kết nối giữa giao dịch trả 500 `INTERNAL_ERROR`. Dữ liệu đã được
  rollback nên gửi lại cùng `requestId` là an toàn (`docs/modules/tickets.md`).

### Theo dõi

- Bộ đồng thời và lưu bền đã chạy trên PostgreSQL 18.6 và Windows 11 trong lượt
  cài sạch 2.20 ngày 11/12 (backend 336/336, log ở #33). An và Hưng đã chạy bộ
  2.8 trên PostgreSQL 18.6.
- Chưa có ca chung giữa cấp số và `recall`/`start`/`complete`/`no-show`. Các
  thao tác đó cũng khóa phiên trước (`queue.repository.js`).
- `cancelWaiting` (hủy phiếu, 2.13 của Đạt) vẫn ghi
  `updated_at = CURRENT_TIMESTAMP`, tức thời điểm bắt đầu giao dịch. Đây là góp
  ý đồng nhất với 2.8, không phải lỗi đã tái hiện; Đạt quyết định có sửa hay không.
- Khi DB tắt, `POST /tickets` trả 401 từ tầng phiên đăng nhập (ghi nhận ở 3.8,
  đã báo Hưng).

## Căn cứ và phạm vi

- `docs/architecture/shared-design-v1.0.md`, `docs/api/openapi.yaml`,
  `docs/architecture/erd.md`, `docs/architecture/ticket-state-machine.md`.
- [Sprint Plan EN](../planning/MediQueue_Group11_Sprint_Plan.xlsx), task 1.7, 1.8, 1.9, 2.7, 2.8, 3.7, 3.8 và hướng dẫn TV2.
- Đức Anh làm Ticket, cấp số, đọc phiếu riêng, `waitingAhead` và `requestId`.
- Ngoài phạm vi: hủy phiếu (Đạt, 2.13), gọi/tiếp nhận/ghi vắng (Hoàng Anh),
  vòng đời phiên (An), xác thực và PatientAccess (Hưng), helper TicketEvent (Trực).
- API phiếu riêng chỉ dành cho REPRESENTATIVE có PatientAccess. STAFF không dùng
  các API này trong phạm vi hiện tại.
- Sprint 1 làm cấp số, đọc phiếu và ràng buộc DB. Gửi lại đầy đủ (2.7) và
  kiểm thử đồng thời (2.8) thuộc Sprint 2.

## User stories và tiêu chí chấp nhận

### TIC-01 Lấy số cho hồ sơ được phép (1.7, 1.8)

Là người đại diện đã đăng nhập, tôi muốn lấy số cho hồ sơ mình được phép để
được xếp vào hàng chờ của phiên đang OPEN.

- `POST /api/v1/tickets` nhận đúng `patientId`, `sessionId`, `requestId`, cả ba
  là UUID. Thiếu trường, sai định dạng hoặc có trường thừa trả 400.
- Chưa đăng nhập trả 401. Tài khoản STAFF hoặc không có PatientAccess với
  `patientId` trả 403. Không tạo phiếu và không đổi bộ đếm.
- `sessionId` không tồn tại trả 404. Phiên STOPPED hoặc CLOSED trả 409 và không
  cấp số mới.
- Thành công trả 201 `{data: TicketView}`. `ticket.status` là WAITING và
  `number` bằng `last_issued_number + 1` của chính phiên đó.
- `issued_by_user_id` lấy từ phiên đăng nhập, không lấy từ body.
- Tạo Ticket, tăng `last_issued_number` và ghi TicketEvent `ISSUED`
  (null → WAITING, actor là người gửi) trong cùng một giao dịch. Khóa
  `queue_sessions` trước `tickets`. Lỗi giữa chừng phải hoàn tác toàn bộ.
- Không lấy số bằng cách đếm phiếu hiện có. Số đã cấp không được cấp lại, kể cả
  khi phiếu bị hủy hoặc đã kết thúc.

### TIC-02 Một phiếu hoạt động cho mỗi hồ sơ trong phiên (1.7, 2.8)

Là nhân viên vận hành, tôi cần mỗi người bệnh chỉ có một lượt đang hoạt động,
dù có nhiều người đại diện.

- Hồ sơ đã có phiếu WAITING, CALLED hoặc REGISTERING trong phiên mà gửi kèm
  `requestId` mới thì trả 409 `ACTIVE_TICKET_EXISTS`, kèm `details.ticketId` của
  phiếu đang có.
- Quy tắc áp dụng theo `patientId`, không theo tài khoản: đại diện thứ hai của
  cùng hồ sơ cũng nhận 409.
- Một tài khoản lấy số cho hai hồ sơ khác nhau thì được hai phiếu riêng, mỗi
  phiếu gắn đúng `patientId`.
- Khi phiếu cũ đã kết thúc (COMPLETED, CANCELLED, NO_SHOW) và phiên vẫn OPEN,
  hồ sơ lấy được phiếu mới với `requestId` mới. Số mới lớn hơn số cũ.
- Partial unique index ở DB chặn phiếu thứ hai khi có yêu cầu đồng thời. Không
  dựa vào việc ẩn nút trên UI.

### TIC-03 Xem phiếu theo ticketId (1.8)

Là người đại diện, tôi muốn mở lại phiếu đã lấy, kể cả phiếu đã kết thúc.

- `GET /api/v1/tickets/{ticketId}` trả 200 `{data: TicketView}` với mọi trạng
  thái của phiếu.
- Quyền kiểm tra theo `patientId` của phiếu. Đại diện khác có PatientAccess với
  cùng hồ sơ xem được phiếu đó.
- Không có quyền với hồ sơ thì trả 403 và không trả trường nào của phiếu, kể cả
  khi biết `ticketId`.
- `ticketId` sai định dạng trả 400. Không tồn tại trả 404.

### TIC-04 Tìm phiếu đang hoạt động sau khi tải lại trang (1.8)

Là người đại diện, tôi muốn tìm lại phiếu đang hoạt động của hồ sơ sau khi tải
lại trang hoặc đổi thiết bị.

- `GET /api/v1/tickets/active?patientId=...&sessionId=...` kiểm tra quyền theo
  `patientId` trước khi truy vấn.
- Có phiếu WAITING, CALLED hoặc REGISTERING thì trả `{data: TicketView}`. Không
  có thì trả 200 với `data: null`.
- Thiếu tham số hoặc sai định dạng UUID trả 400.

### TIC-05 Số phiếu đang chờ phía trước (1.8)

Là người đại diện, tôi muốn biết còn bao nhiêu phiếu chờ trước mình.

- Khi phiếu đang WAITING, `waitingAhead` là số phiếu WAITING cùng phiên có
  `number` nhỏ hơn. Giá trị có thể bằng 0.
- Không tính phiếu CANCELLED, NO_SHOW, COMPLETED và phiếu đang CALLED hoặc
  REGISTERING.
- Khi phiếu không ở trạng thái WAITING, `waitingAhead` là null.
- Sau khi phiếu được gọi, lần đọc kế tiếp trả `status = CALLED` và
  `waitingAhead = null`.
- `waitingAhead` không phải thời gian chờ dự kiến.

### TIC-06 Gửi lại không sinh phiếu mới (2.7)

Là người đại diện dùng mạng chậm, tôi muốn bấm thử lại mà không bị cấp thêm số.

- Khóa gửi lại là (`issued_by_user_id`, `request_id`), tra trên toàn bộ lịch sử
  Ticket. Việc tra diễn ra sau khi xác thực và kiểm tra quyền, nhưng trước khi
  kiểm tra phiên OPEN.
- Cùng khóa, cùng `patientId` và `sessionId` thì trả 200 với cùng `ticketId` và
  trạng thái hiện tại. Áp dụng cả khi phiếu đã kết thúc hoặc phiên đã đóng.
  Không tăng số và không ghi thêm sự kiện.
- Cùng khóa nhưng khác `patientId` hoặc `sessionId` trả 409
  `IDEMPOTENCY_CONFLICT`. Không ghi đè yêu cầu cũ.
- Tài khoản đã mất quyền với hồ sơ thì nhận 403. Không dùng gửi lại để đọc
  phiếu ngoài quyền.
- Hai lần gửi lại đồng thời cùng khóa chỉ tạo một phiếu. Khi gặp vi phạm unique,
  server rollback, đọc lại yêu cầu cũ và trả 200, không trả 500.

### TIC-07 Cấp số đồng thời và ngừng nhận số (2.8, 3.7, 3.8)

Là nhóm vận hành, tôi cần cấp số đúng khi có nhiều yêu cầu cùng lúc hoặc khi
phiên vừa ngừng nhận số.

- 20 hồ sơ khác nhau gửi đồng thời thì được 20 phiếu, 20 số khác nhau và 20 sự
  kiện ISSUED trong DB.
- Hai đại diện của cùng hồ sơ gửi đồng thời với hai `requestId` khác nhau thì
  chỉ có một phiếu hoạt động. Yêu cầu còn lại nhận 409 `ACTIVE_TICKET_EXISTS`.
- Sau khi STOPPED đã được commit, yêu cầu cấp mới không tạo phiếu.
- Khởi động lại API không làm mất phiếu và không cấp lại số đã dùng.
- Test đồng thời kiểm tra dữ liệu cuối trong DB, không chỉ mã HTTP.

## Dữ liệu bàn giao trong 1.7

- `003_tickets.sql`: bảng `tickets` gồm `ticket_id`, `session_id`, `patient_id`,
  `issued_by_user_id`, `request_id`, `number`, `status`, `last_called_at`,
  `created_at`, `updated_at`. Dùng UUID và `TIMESTAMPTZ`; FK tới
  `queue_sessions`, `patient_profiles` và `users`.
- Ràng buộc: CHECK `number >= 1`; CHECK `status` thuộc sáu trạng thái; unique
  (`session_id`, `number`); partial unique (`session_id`, `patient_id`) với
  WAITING/CALLED/REGISTERING; unique (`issued_by_user_id`, `request_id`).
- Ràng buộc một phiếu CALLED/REGISTERING mỗi phiên thuộc quy tắc của Hoàng Anh.
  Hai bên cần thống nhất đặt index này ở 003 hay ở migration riêng.
  *(Đã chốt: đặt ở 003 với tên `uq_tickets_counter_slot`.)*
- `004_ticket_events.sql` ghép theo thiết kế `ticket-event.md` của Trực (1.19).
- API trả camelCase qua DTO thống nhất; DB dùng snake_case.

## Ranh giới và bàn giao

- 1.7: `ticket-issue.service.js`, `ticket.repository.js`, migration 003/004 và
  test giao dịch trên PostgreSQL thật. Bàn giao cấu trúc Ticket cho Hoàng Anh,
  Đạt và Trực.
- 1.8: `ticket.routes.js` và `ticket-query.service.js`. Quyền dùng
  `patient-access.service.js` của Hưng. Gửi ví dụ phản hồi và lỗi cho Đạt trước
  khi 1.14 bắt đầu.
- Hoàng Anh đọc Ticket để gọi FIFO. Mọi chuyển trạng thái phải giữ ràng buộc
  một phiếu hoạt động.
- Trực làm API công khai riêng, không tái dùng TicketView.
- Không sửa auth, phiên, FIFO, hủy hoặc khung app thay chủ mô đun.

## Câu hỏi cần An chốt

*(Cập nhật 3.9: cả hai câu hỏi đã có kết quả, xem ghi chú dưới mỗi câu. Nội dung
câu hỏi giữ nguyên để tiện tra lại.)*

1. **Mã lỗi khi lấy số mới lúc phiên STOPPED hoặc CLOSED.** v1.0 quy định 409
   nhưng chưa nêu `code`. Đề xuất dùng `INVALID_STATE`, giống các API phiên.
   Cũng có thể dùng mã riêng như `SESSION_NOT_OPEN` để Đạt hiển thị thông báo
   rõ hơn.
   *Kết quả: An chốt `INVALID_STATE` ngày 04/11.*
2. **Thứ tự kiểm tra của `POST /tickets`.** Đề xuất: 400 đầu vào, 401, 403 vai
   trò, 403 PatientAccess, tra khóa gửi lại, 404 phiên, 409 phiên không OPEN,
   rồi 409 `ACTIVE_TICKET_EXISTS`. Cách này giữ đúng nguyên tắc kiểm tra quyền
   trước khi trả dữ liệu và tra yêu cầu cũ trước điều kiện OPEN.
   **Kết quả** (sửa ở 3.9 theo review của An và Hưng trên PR #64): thứ tự
   đang áp dụng **khác đề xuất ở chỗ 400**. Có hai lớp kiểm tra 400 tách biệt:

   - **Lớp chung, chạy trước router và trước `authenticate`**, áp dụng cho mọi
     API:
     - kiểm tra Origin (`origin.js`): 403 khi Origin không được phép, 400 khi
       có thân mà không phải `application/json`;
     - `express.json`: JSON sai cú pháp trả 400 qua `error-handler.js`.
   - **Với JSON hợp lệ, `POST /tickets` chạy:** `authenticate` (401) →
     `requireRepresentative` (403 vai trò, Hưng 2.4) → kiểm tra nội dung thân
     (400 `VALIDATION_ERROR`) → `PatientAccess` (403) → tra khóa gửi lại (200
     trả phiếu cũ hoặc 409 `IDEMPOTENCY_CONFLICT`) → khóa phiên (404) → tra lại
     khóa trong giao dịch → 409 `INVALID_STATE` → 409 `ACTIVE_TICKET_EXISTS`.

   Như vậy 400 nội dung đứng **sau** 401 và 403 vai trò, không đứng đầu như đề
   xuất. Từ `PatientAccess` trở đi thì khớp đề xuất. An đã thử trên main
   `7cf6d5a` với DB mới: cùng thân `{}`, chưa đăng nhập trả 401, STAFF trả 403,
   rep_a trả 400. Đề xuất ở trên giữ nguyên làm lịch sử; code không đổi để
   khớp tài liệu.

## Phần còn lại của task 1.9 (ghi chép Sprint 1)

*(Giữ lại để tra cứu. Phần còn lại hiện hành nằm ở mục "Theo dõi" phía trên.)*

- An duyệt user stories/AC.
- Cập nhật `docs/modules/tickets.md` theo phần đã tích hợp sau 1.7 và 1.8.
- Review 1.10 và 1.11 của Hoàng Anh; xử lý review phần mình.
- Kiểm tra tích hợp, planning, review và retrospective có bằng chứng trên Issue.
- 8 giờ trong kế hoạch là ước lượng; giờ thực tế do tác giả tự ghi.
