# Yêu cầu mô đun người bệnh

Đặng Thành Đạt phụ trách màn hình người bệnh và nghiệp vụ hủy phiếu.
Hồ Sỹ Hoàng Anh review theo phân công. Các yêu cầu dưới đây được đối chiếu
trên `main@6b3a94a` ngày 27/12/2026 cho WBS 3.15.

## Căn cứ và phạm vi

- `docs/architecture/shared-design-v1.0.md` và `docs/api/openapi.yaml`.
- [Sprint Plan EN](../planning/MediQueue_Group11_Sprint_Plan.xlsx), task 1.13, 1.14, 1.15 và hướng dẫn TV4.
- Một quầy, một hàng thông thường, tài khoản và hồ sơ giả lập.
- Đạt làm màn hình sau đăng nhập; Hưng làm LoginPage và quyền hồ sơ.
- Task 1.13 dùng mock; task 1.14 nối API thật và PostgreSQL.
- Hủy phiếu, polling 3 giây và phục hồi kết nối đầy đủ thuộc Sprint 2.

## User stories và tiêu chí chấp nhận

### PAT-01 Chọn đúng hồ sơ

Là người đại diện đã đăng nhập, tôi muốn chọn hồ sơ được cấp quyền để xem
và lấy số cho đúng người bệnh.

- Danh sách dùng `GET /api/v1/patients`, gồm `patientId`, `code`, `displayName`.
- Hồ sơ đang chọn luôn được thể hiện rõ bằng tên và mã.
- Đổi hồ sơ xóa phiếu cũ ngay; phản hồi cũ về trễ không ghi đè hồ sơ mới.
- Không có hồ sơ thì giải thích rõ và không cho lấy số.
- Lỗi tải hồ sơ được báo bằng chữ; UI không tự cấp hoặc thêm hồ sơ.

### PAT-02 Lấy số trong phiên đang nhận

Là người đại diện, tôi muốn lấy số cho hồ sơ đã chọn khi phiên đang OPEN.

- Dùng phiên từ `GET /api/v1/sessions/current`; `data=null` nghĩa là chưa có phiên.
- Khi chưa chọn hồ sơ, đang tải, đang gửi, không có phiên hoặc phiên không OPEN,
  nút lấy số không được phép gửi yêu cầu mới.
- `POST /api/v1/tickets` gửi `patientId`, `sessionId`, `requestId`.
- Chỉ hiển thị phiếu sau phản hồi thành công; lỗi không được coi là đã lấy số.
- Task 1.14 giữ nguyên cả ba trường khi thử lại cùng thao tác. Backend quyết
  định cấp số, quyền và chống trùng; UI không tự tạo số thứ tự.

### PAT-03 Xem phiếu và số người đang chờ phía trước

Là người đại diện, tôi muốn xem số và trạng thái phiếu của hồ sơ đang chọn.

- Dùng `TicketView = { ticket, waitingAhead }` từ hợp đồng v1.0, bọc trong `{data}`.
- Dùng `GET /tickets/active?patientId=...&sessionId=...` để tìm phiếu hoạt động;
  task 1.14 kiểm tra đọc lại sau reload bằng API thật.
- WAITING hiển thị "Đang chờ" và `waitingAhead`, kể cả khi bằng 0.
- CALLED hiển thị "Đã được gọi" và hướng dẫn đến quầy.
- Các trạng thái được giải thích bằng chữ, không chỉ dựa vào màu.
- `waitingAhead` là số phiếu WAITING phía trước, không phải thời gian khám.
- COMPLETED chỉ nghĩa là hoàn tất đăng ký tại quầy.

### PAT-04 Dùng được trên màn hình nhỏ và khi tải lỗi

Là người dùng điện thoại, tôi muốn đọc rõ hồ sơ, số, trạng thái và thông báo.

- Màn hình rộng 360 px không tràn ngang, thao tác chính đọc và bấm được.
- Có trạng thái đang tải, không có hồ sơ, chưa có phiên, chưa có phiếu và lỗi.
- Trong lúc đang gửi, chặn bấm lấy số lặp và chặn đổi hồ sơ để tránh nhầm thao tác.
- Dùng label cho trường chọn, nút HTML và thông báo lỗi có thể đọc bằng trình đọc màn hình.

## Ranh giới và bàn giao

### Bổ sung Sprint 2 (02/12/2026)

- **PAT-05 Hủy đúng phiếu:** chỉ WAITING trong OPEN/STOPPED và đúng quyền đại diện.
  Chỉ báo Đã hủy sau xác nhận; 409 khi quầy vừa gọi phải đọc trạng thái thật,
  không tự chuyển thành CANCELLED. Không thêm sự kiện hủy nếu bị từ chối.
- **PAT-06 Theo dõi và phục hồi:** đọc lại sau mỗi 3 giây nghỉ giữa các lượt;
  vị trí lấy từ API. CALLED và NO_SHOW do quầy thay đổi phải được hiển thị đúng.
  Mất mạng hiện thời điểm dữ liệu cũ, khóa ghi và tự phục hồi sau đọc thành công.
- **PAT-07 Cô lập thao tác:** đổi hồ sơ/rời trang hủy lượt đọc cũ;
  không hiển thị phiếu của hồ sơ trước. 401/403 ẩn phiếu và danh sách hồ sơ.
  Thử lại cấp số giữ nguyên requestId, không phát sinh phiếu trùng.
- Hủy trong STOPPED vẫn hợp lệ nhưng không được lấy số mới.
  Kiểm thử tích hợp phải dùng API quầy thật cho gọi/ghi vắng, không UPDATE trạng thái
  bằng SQL thay cho hành vi người dùng.
- [Mô đun người bệnh](../modules/patient.md) mô tả luồng đã ghép và giới hạn khi tải lại.

### Chủ trì các phần tích hợp

- 1.13: wireframe desktop/mobile, PatientPage và mock tách riêng, bằng chứng UI.
- 1.14: nối http.js chung sau 1.13 FS, 1.5 FS, 1.8 FS; xác minh trên DB thật.
- 2.13: chỉ REPRESENTATIVE có PatientAccess được hủy WAITING trong OPEN/STOPPED;
  Ticket và TicketEvent cùng giao dịch, khóa QueueSession trước Ticket.
- 2.14: nút hủy, polling 3 giây, dữ liệu cũ/mất mạng, xung đột và retry đầy đủ.
- Không sửa auth, cấp/đọc phiếu, FIFO hoặc khung app thay chủ mô đun.


## Đối chiếu Sprint 3

Giữ các tiêu chí PAT-01 đến PAT-07. Bổ sung cách kiểm tra theo
[thiết kế chung #47](https://github.com/laian2006/MediQueue/issues/47#issuecomment-7538839163)
và [hồ sơ kiểm thử 3.15](../testing/cases/3-15.md).

| Yêu cầu | Tình huống cần quan sát | Bằng chứng trên main |
| --- | --- | --- |
| PAT-01, PAT-07 | Đổi P002 sang hồ sơ khác khi phản hồi còn trên đường về. Đăng xuất ở tab thứ hai phải xóa cả tên, phiếu, lỗi cũ và dừng đọc định kỳ. | [Cô lập hồ sơ](../testing/evidence/3-15/main/patient-isolation.tap), [đăng xuất](../testing/evidence/3-15/main/auth-logout.tap) |
| PAT-02 | Gửi lại sau khi máy chủ đã cấp nhưng mất phản hồi. Cùng bộ ba định danh phải trả cùng phiếu. Tải lại trang chỉ đọc. | [Lấy số](../testing/evidence/3-15/main/patient-flow.tap) |
| PAT-03 | Giá trị 1 hiển thị thành 001. Quầy gọi 001 thì 002 còn chờ. Bảng công khai chỉ nhận số, trạng thái và thời điểm cập nhật. | [Người bệnh, quầy và bảng](../testing/evidence/3-15/main/public-board-flow.tap) |
| PAT-04 | Một header, bố cục một cột dưới 768 px. Chọn hồ sơ bằng bàn phím, phóng trang 200% vẫn dùng được nút hủy và đăng xuất. | [Bố cục](../testing/evidence/3-15/patient/layout.txt), [zoom](../testing/evidence/3-15/patient/zoom.txt) |
| PAT-05, PAT-06 | Hủy khi ngừng cấp số, mất mạng rồi phục hồi, xung đột 409 khi quầy đã gọi, ghi vắng sau T. | [Hủy và theo dõi phiếu](../testing/evidence/3-15/main/patient-cancel.tap) |

Giới hạn về tương phản viền ô chọn và nút thử lại được theo dõi tại
[#80](https://github.com/laian2006/MediQueue/issues/80). Kiểm tra bố cục đạt
chưa đủ để kết luận mọi tiêu chí tiếp cận đều đạt.

## Nguồn bàn giao

- Sprint 1 có [yêu cầu #1](https://github.com/laian2006/MediQueue/pull/1),
  [giao diện mẫu #2](https://github.com/laian2006/MediQueue/pull/2) và
  [luồng thật #14](https://github.com/laian2006/MediQueue/pull/14).
- Sprint 2 có [hồ sơ 2.15](../testing/cases/2-15.md) và [review quầy](../testing/reviews/2-15-staff.md).
- Sprint 3 có [review chéo và đối chiếu các lần bàn giao](../testing/reviews/3-15-staff.md).
  Giờ thực tế và việc tham dự sự kiện cần nguồn xác nhận riêng.
