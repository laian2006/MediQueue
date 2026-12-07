# Mô đun người bệnh — bàn giao 2.15

Chủ trì: Đặng Thành Đạt. Reviewer: Hồ Sỹ Hoàng Anh. Đối chiếu ngày 02/12/2026.
Nền đã tích hợp: `main@13e6f70`. API hủy 2.13 đã merge qua [#15](https://github.com/laian2006/MediQueue/pull/15).
Giao diện 2.14 được bàn giao riêng tại [#16](https://github.com/laian2006/MediQueue/pull/16);
các hành vi polling/hủy dưới đây thuộc PR đó, chưa tuyên bố đã có trên main.

## Luồng và ranh giới

`PatientPage.jsx` quản lý hồ sơ đang chọn, thao tác lấy/hủy và thông báo.
`patient.api.js` dùng `http.js` chung, cookie đăng nhập của Hưng; không tự giữ token.
`usePatientTicket.js` trong 2.14 đọc phiên và phiếu, không tự tính FIFO hay số người chờ.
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

## Kiểm tra và tích hợp

Ca API: `server/tests/integration/tickets.api.test.js` (gồm hủy 2.13),
`queue.test.js`. Ca UI: `tests/e2e/patient-flow.spec.js`, `patient-cancel.spec.js`.
Kết quả 2.14 và ảnh được lưu trong PR #16 tại `docs/testing/cases/2-14.md`.
Review phần quầy 2.16/2.17: [biên bản kiểm tra](../testing/reviews/2-15-staff.md).

Backend logout đã có trên main. Nút logout/chuyển tài khoản là phạm vi Hưng,
đang ở PR #37; kiểm tra 2.14 dùng logout API thật để xác nhận polling ẩn dữ liệu
sau khi cookie mất hiệu lực, chưa tuyên bố nghiệm thu nút logout chưa merge.

2.15 chỉ hoàn tất khi có review phần mình, bằng chứng phối hợp/demo/retro và giờ thực tế.
Tài liệu này không thay thế các hoạt động đó. Sau #16 được review/merge và chạy lại
trên main, tiếp tục 3.13; lỗi/hướng dẫn phát sinh đưa vào 3.14 theo phụ thuộc FS.
