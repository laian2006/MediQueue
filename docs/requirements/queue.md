# Yêu cầu mô đun tiếp nhận tại quầy

WBS hồ sơ: 3.12. Chủ trì: Hồ Sỹ Hoàng Anh. Reviewer: Lê Đức Anh. Đối chiếu ngày 13/12/2026.

Tài liệu tổng hợp hành vi hiện có theo [state machine](../architecture/ticket-state-machine.md) và [OpenAPI](../api/openapi.yaml), không thay đổi hợp đồng. Phần triển khai ứng dụng được đối chiếu tại main `f7f0500af4d3a4e1f748e41d8154bb93c19fa19d`. Bộ kiểm thử bổ sung 3.10 và tài liệu/hồi quy 3.11 đang ở PR #70/#71, chưa coi là đã ghép main.

## Phạm vi và các bên

Một quầy đăng ký, một hàng chờ thông thường, tài khoản/hồ sơ giả lập. Hoàng Anh chủ trì FIFO và API tiếp nhận; Trung chủ trì giao diện quầy; An chủ trì phiên; Hưng chủ trì xác thực/quyền; Đức Anh chủ trì cấp/đọc phiếu; Đạt chủ trì giao diện người bệnh và hủy WAITING. COMPLETED là hoàn tất đăng ký, không phải hoàn tất khám.

## User stories và tiêu chí chấp nhận

| Mã | Nhu cầu của nhân viên | Tiêu chí chấp nhận |
| --- | --- | --- |
| QUE-01 | Xem hàng chờ và lượt hiện tại đúng phiên | waiting trả WAITING theo number tăng; current trả Ticket hoặc null, T và serverTime; không tạo số giả |
| QUE-02 | Gọi đúng người tiếp theo | Khi quầy rảnh chọn WAITING có số nhỏ nhất trong phiên; CALLED/REGISTERING làm quầy bận; hàng rỗng bị từ chối |
| QUE-03 | Gọi lại khi chưa có người đến | Chỉ CALLED được recall; giữ ticketId/number; cập nhật lastCalledAt và sự kiện RECALLED; tính lại T |
| QUE-04 | Tiếp nhận và hoàn tất | CALLED -> REGISTERING -> COMPLETED; chỉ hoàn tất mới giải phóng slot trong luồng này |
| QUE-05 | Ghi vắng theo thời gian máy chủ | Chỉ CALLED và đủ T, mặc định 60 giây; đúng T được phép, trước T trả NO_SHOW_TOO_EARLY; không tự động ghi vắng |
| QUE-06 | Giữ đúng trạng thái khi nhiều thao tác tranh nhau | Gọi/gọi, gọi/hủy, start/no-show và recall/no-show chỉ tạo kết quả hợp lệ; tối đa một phiếu chiếm quầy; phiếu kết thúc không trở lại trạng thái hoạt động |
| QUE-07 | Có lịch sử đúng với phiếu | Khóa phiên trước phiếu, đọc lại sau khi chờ; cập nhật Ticket và ghi TicketEvent cùng transaction; audit thất bại phải rollback |
| QUE-08 | Vận hành đúng quyền và phiên | Mọi queue endpoint cần STAFF; input UUID hợp lệ; OPEN/STOPPED xử lý phiếu cũ, CLOSED bị từ chối; lỗi không làm thay đổi dữ liệu |
| QUE-09 | Giao diện theo sự thật từ API | Chỉ thông báo thành công sau xác nhận; khi 409 hoặc mất phản hồi phải đọc lại; không dùng countdown phía trình duyệt để tự quyết định no-show |

## Ranh giới tích hợp

- Cấp số, requestId và retry dùng mô đun tickets của Đức Anh; không cấp số trong queue/UI.
- Hủy do đại diện có PatientAccess thực hiện khi WAITING và phiên OPEN/STOPPED; tranh chấp hủy/gọi phải cùng thứ tự khóa với queue.
- API trả dữ liệu đúng quyền; public board giữ DTO công khai đã ẩn định danh.
- 401/403 không được để lại dữ liệu bảo vệ trên UI; đổi hồ sơ/tài khoản phải bỏ phản hồi cũ.
- Quy tắc/DTO/schema mới chỉ được thay đổi sau thống nhất với An và chủ phần liên quan.

## Đối chiếu bằng chứng

| Phạm vi | Nguồn |
| --- | --- |
| Quy tắc/timeout và API đã có | server/src/modules/queue/__tests__/; server/tests/integration/queue.test.js |
| Ca đồng thời bổ sung | [3.10](../testing/cases/3-10.md), PR #70, chưa ghép main tại ngày đối chiếu |
| Hồi quy 3.11 | [3.11](../testing/cases/3-11.md), PR #71, chưa ghép main tại ngày đối chiếu |
| Review điểm ghép người bệnh/hủy | [3.12](../testing/cases/3-12.md) và evidence/3-12/review-3-13.md, review-3-14.md |
| Vận hành quầy và UI | [queue module](../modules/queue.md), [staff module](../modules/staff.md) |

Đây là tài liệu đề xuất cập nhật của 3.12, chưa thay thế quyết định review/nghiệm thu. Không suy từ test đạt thành toàn bộ sprint, thiết bị thật, khả năng truy cập hoặc thử tải đã đạt.
