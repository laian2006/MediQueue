# Mô đun người bệnh

Đặng Thành Đạt phụ trách mô đun. Hồ Sỹ Hoàng Anh review theo phân công.
Bản đối chiếu ngày 27/12/2026 là `main@6b3a94a`.

- API hủy [#15](https://github.com/laian2006/MediQueue/pull/15) và giao diện hủy, tự cập nhật [#16](https://github.com/laian2006/MediQueue/pull/16) đã có trên main.
- Đăng xuất [#37](https://github.com/laian2006/MediQueue/pull/37) và kiểm thử cô lập [#55](https://github.com/laian2006/MediQueue/pull/55) đã tích hợp. [Xác nhận của Đạt](https://github.com/laian2006/MediQueue/issues/29#issuecomment-7550463602) được dẫn ở [hồ sơ 2.15](../testing/cases/2-15.md).
- Màn hình [#57](https://github.com/laian2006/MediQueue/pull/57) dùng header chung [#61](https://github.com/laian2006/MediQueue/pull/61) và đăng nhập/đăng xuất [#63](https://github.com/laian2006/MediQueue/pull/63).

## Luồng và ranh giới

`PatientPage.jsx` quản lý hồ sơ đang chọn, thao tác lấy/hủy và thông báo.
`patient.api.js` dùng `http.js` chung, cookie đăng nhập của Hưng; không tự giữ token.
`usePatientTicket.js` đọc phiên và phiếu, không tự tính FIFO hay số người chờ.
`TicketCard.jsx` trình bày trạng thái trả về, COMPLETED chỉ nghĩa là hoàn tất đăng ký.
`/patient-demo` dùng mock tách riêng, không ghi phiếu thật.

API được dùng: `GET /patients`, `GET /sessions/current`, `GET /tickets/active`,
`GET /tickets/{ticketId}`, `POST /tickets`, `POST /tickets/{ticketId}/cancel`
(đều dưới `/api/v1`). Request cấp gửi bộ `patientId/sessionId/requestId`;
hủy không gửi body. Thành công trả `TicketView = { ticket, waitingAhead }` trong `{data}`.
Phiếu phải khớp cả hồ sơ và phiên đang chọn trước khi đưa lên màn hình.

## Quy tắc thao tác

- Lấy số chỉ trong OPEN, không có phiếu hoạt động, dữ liệu đã đọc thành công.
  Khi chưa nhận được xác nhận, lần thử lại cùng thao tác giữ nguyên bộ request;
  backend 2.7 quyết định phát lại hoặc từ chối. Không tự sinh số trên client.
- Hủy chỉ WAITING trong OPEN hoặc STOPPED, đại diện phải có PatientAccess.
  Server kiểm tra quyền, khóa QueueSession trước Ticket, đổi trạng thái có điều kiện
  và ghi CANCELLED trong cùng transaction. Hủy/gọi tranh nhau chỉ một bên thắng.
- Hủy thành công hiện CANCELLED; lỗi mạng/409 yêu cầu đọc lại trước khi cho ghi tiếp.
  CALLED/REGISTERING/NO_SHOW/COMPLETED không có nút hủy.
- Polling: sau một lượt đọc kết thúc, chờ 3 giây mới đọc tiếp; timeout đọc 8 giây.
  Dừng khi đang ghi, gặp lỗi quyền, bỏ chọn hồ sơ hoặc rời màn hình; hủy request cũ.
  Sau thao tác cần đối chiếu, đọc lại ngay. Phiếu hết hoạt động được đọc bằng ID
  khi vẫn đang theo dõi cùng hồ sơ/phiên để hiển thị trạng thái cuối.
- Mất mạng giữ dữ liệu kèm thời điểm đồng bộ cũ, khóa ghi; đọc thành công mới bỏ cảnh báo.
  401/403 ẩn dữ liệu được bảo vệ và yêu cầu đăng nhập/tải lại hồ sơ.
  Đổi hồ sơ xóa phiếu đang hiển thị và thao tác thử lại của hồ sơ trước.
- Reload chỉ tìm phiếu hoạt động; không phải màn hình lịch sử phiếu đã kết thúc.


## Khi thay đổi hồ sơ hoặc tài khoản

Khi chọn hồ sơ khác, `selectPatient` bỏ phiếu, lỗi và yêu cầu thử lại của hồ sơ trước.
`usePatientTicket` hủy lượt đọc cũ và kiểm tra hồ sơ, phiên trước khi nhận kết quả.
Đăng xuất thành công làm App gỡ màn hình. Cơ chế `sessionSync` báo các tab liên quan
để xóa trạng thái cũ. Trong ca kiểm hai tab, tab giữ P002 trở về đăng nhập mà không
cần tải lại. Tài khoản `rep_b` chỉ thấy P001 và P003, đọc phiếu P002 nhận 403.

## Hiển thị và bàn giao

`TicketCard` giữ nguyên giá trị số từ API, thêm số 0 bên trái đến tối thiểu ba chữ số
khi hiển thị. Chỉ WAITING có dòng số người chờ phía trước. Dưới 768 px, hồ sơ nằm
trên phiếu. Từ 768 px, hai cột chia theo tỷ lệ 38/62.

- [Hướng dẫn dùng và kịch bản hai phiếu](../demo/patient-guide.md).
- [Đối chiếu PAT-01 đến PAT-07](../requirements/patient.md) và [kết quả 3.15](../testing/cases/3-15.md).
- Các ca API ở `server/tests/integration/tickets.api.test.js`, `queue.test.js` và `queue-concurrency.test.js`.
  Các ca trình duyệt ở `tests/e2e/patient-*.spec.js`, `auth-logout.spec.js` và `public-board-flow.spec.js`.
- [#80](https://github.com/laian2006/MediQueue/issues/80) theo dõi hai viền điều khiển còn dùng màu cũ trên bản đối chiếu. Kiểm lại sau khi ghép [#81](https://github.com/laian2006/MediQueue/pull/81) cùng màu chung [#78](https://github.com/laian2006/MediQueue/pull/78).
