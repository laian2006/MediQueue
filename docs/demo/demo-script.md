# Demo quầy ngoại trú · 3.20

Bản diễn tập [28855fc](https://github.com/laian2006/MediQueue/commit/28855fcfcbffb905c0ca6cbaa028a83933930d09). Dùng [README](../../README.md) và seed cùng mã, DB mới không có phiên, API + preview. Chỉ dùng dữ liệu giả. Mở ba hồ sơ trình duyệt riêng để cookie và tín hiệu đổi tài khoản không ảnh hưởng nhau. Đặt bảng công khai cạnh quầy.

| Bước | Thao tác | Khán giả cần thấy |
| --- | --- | --- |
| 1 | Tại / kiểm tra kết nối. Mở /board ẩn danh. | DB sẵn sàng, quầy và hàng chờ trống. |
| 2 | Đăng nhập staff_01 ở /login, chọn Mở phiên tại /staff. | Đang nhận số, chưa cấp số. |
| 3 | Ở cửa sổ khác đăng nhập rep_a. Chọn lần lượt P001 và P002 tại /patient, mỗi lần bấm Lấy số đăng ký một lần. | Sau nhịp cập nhật, quầy và bảng cùng chờ 001, 002. Bảng không chứa họ tên hoặc mã hồ sơ. |
| 4 | Nhân viên chọn Gọi số tiếp theo. | 001 chuyển lên quầy, 002 còn chờ. Không gọi lượt mới khi quầy bận. |
| 5 | Chọn Bắt đầu tiếp nhận, chờ bảng đổi rồi Hoàn tất đăng ký. | Bảng đổi sang Đang đăng ký tại quầy rồi bỏ 001. Hàng chờ còn 002. |
| 6 | Ngừng cấp số. Gọi, bắt đầu và hoàn tất lượt 002. Đóng phiên. | Quầy tiếp tục xử lý phiếu cũ sau khi ngừng. Chỉ đóng khi hết phiếu hoạt động. |
| 7 | Đăng xuất hai tài khoản sau khi thao tác có phản hồi. | Trở về đăng nhập, bảng công khai vẫn đọc được. |

**Tình huống dự phòng.** Chỉ ngắt mạng trong tab board sau khi có dữ liệu. Chờ cảnh báo dữ liệu cũ, kết nối lại và bấm Thử lại. Nếu lệnh ghi mất xác nhận, đọc lại trạng thái trước khi quyết định thao tác tiếp. Xem [hướng dẫn phiên](session-guide.md). Khi diễn tập lại, mở phiên mới hoặc dùng DB thử mới, không xóa dữ liệu đang dùng.

Đối chiếu [checklist](release-checklist.md) trước buổi demo và ghi lại sự cố thực tế. Đây là kịch bản, chưa xác nhận buổi demo đã diễn ra.
