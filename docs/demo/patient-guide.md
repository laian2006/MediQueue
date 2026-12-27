# Hướng dẫn lấy số đăng ký

1. **Đăng nhập bằng tài khoản người đại diện.** Mở màn hình **Phiếu đăng ký của bạn**.
2. **Chọn hồ sơ người bệnh.** Kiểm tra tên và mã ở dòng **Đang thao tác** trước khi gửi yêu cầu. Khi đổi hồ sơ, màn hình chuyển sang phiếu của hồ sơ vừa chọn.
3. **Lấy số hoặc theo dõi phiếu.** Bấm **Lấy số đăng ký** khi phiên đang nhận số và hồ sơ chưa có phiếu hoạt động. Nếu màn hình báo chưa nhận được xác nhận, dùng **Thử lại lấy số** cho cùng thao tác. Số hiển thị như `001` là số đăng ký tại quầy.
4. **Đọc trạng thái.** Khi **Đang chờ**, xem số phiếu chờ phía trước. Khi **Đã được gọi**, đến quầy. **Đang tiếp nhận** nghĩa là nhân viên bắt đầu thủ tục. **Đã hoàn tất đăng ký** là xong thủ tục tại quầy.
5. **Hủy nếu không tiếp tục.** Bấm **Hủy phiếu** khi phiếu còn chờ. Phiên ngừng nhận số mới vẫn cho hủy phiếu đang chờ. Nếu quầy vừa gọi, màn hình tải lại trạng thái và hướng dẫn bước tiếp.
6. **Khi mất kết nối**, xem giờ đồng bộ gần nhất. Màn hình tạm khóa thao tác trên dữ liệu cũ. Chọn **Thử tải lại** hoặc đợi kết nối phục hồi.
7. **Đăng xuất khi dùng xong.** Bấm **Đăng xuất** trong thanh trên. Nếu tài khoản đổi ở tab khác, đăng nhập lại theo thông báo.

Khi màn hình báo **Đã ghi nhận vắng**, lượt cũ đã kết thúc. Nếu phiên còn nhận số và hồ sơ chưa có phiếu hoạt động, bạn có thể lấy số mới. Tải lại trang chỉ tìm phiếu đang hoạt động.

Ảnh dùng hồ sơ giả lập trên bản ghép ngày 27/12/2026. [Điện thoại 390 px](../testing/evidence/3-15/patient/after-390.png) · [Máy tính 1440 px](../testing/evidence/3-15/patient/after-1440.png) · [Phóng trang 200%](../testing/evidence/3-15/patient/zoom-full.png).

## Diễn tập hai phiếu cùng quầy

Dùng dữ liệu seed trên môi trường thử, phiên mới và ba hồ sơ trình duyệt tách biệt cho nhân viên, đại diện và bảng công khai. Xem [hướng dẫn quầy](staff-guide.md) và [kết quả diễn tập](../testing/evidence/3-15/patient/rehearse.txt).

| Lượt | Người trình bày thao tác | Điều cần chỉ ra |
| --- | --- | --- |
| Mở phiên | Nhân viên mở phiên ở `/staff`. Đại diện đăng nhập `rep_a` ở cửa sổ riêng. | `/patient` báo đang nhận số. |
| Lấy hai số | Chọn P001, kiểm tên và mã, lấy 001. Đổi sang P002, lấy 002. | P002 có một người chờ phía trước. Trên `/board` chỉ có số, không có tên hồ sơ. |
| Gọi 001 | Đại diện chọn lại P001. Nhân viên gọi số tiếp theo. | Chờ trạng thái **Đã được gọi**. Nút hủy biến mất. Bảng vẫn giữ 002 trong hàng chờ. |
| Tiếp nhận | Nhân viên bắt đầu rồi hoàn tất đăng ký. Dừng ở mỗi bước để màn hình người bệnh tự cập nhật. | P001 lần lượt hiện **Đang tiếp nhận** và **Đã hoàn tất đăng ký**. |
| Kết thúc | Ngừng cấp số, chọn P002 và xử lý lượt 002 ở quầy. Đóng phiên khi hết phiếu hoạt động rồi đăng xuất. | Phiếu đã cấp vẫn được xử lý sau khi ngừng cấp mới. |

Nếu cần minh họa hủy phiếu, thực hiện ở một phiên thử khác để giữ nguyên thứ tự 001 và 002 trong kịch bản chính. Khi mạng chập chờn, kiểm tra trạng thái trước khi thử lại. Không bấm lấy số cho hồ sơ khác để thay cho yêu cầu đang chờ xác nhận.
