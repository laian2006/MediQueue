# Vận hành phiên đăng ký

Áp dụng cho tài khoản nhân viên, màn hình `/staff`.
Chạy ứng dụng theo [README](../../README.md). Dùng cửa sổ riêng tư cho người
đại diện khi thử song song để không dùng chung cookie với nhân viên.

1. Đăng nhập nhân viên, xem khu vực **Phiên đăng ký**. Chỉ bấm **Mở phiên**
   khi không có phiên chưa đóng. Phiên mới bắt đầu bộ đếm 0; phiếu đầu là số 1.
2. Người đại diện đăng nhập ở cửa sổ riêng, chọn hồ sơ và lấy số tại `/patient`.
3. Bấm **Ngừng cấp số** để kết thúc nhận phiếu mới. Phiếu cũ vẫn được xử lý;
   không mở phiên mới trong khi phiên hiện tại chưa đóng.
4. Tại quầy, dùng **Gọi số tiếp theo**, **Gọi lại**, **Bắt đầu tiếp nhận**,
   **Hoàn tất đăng ký**. Hoàn tất ở đây là đăng ký, không phải khám xong.
   Nhân viên có thể ghi vắng khi đủ thời gian chờ do máy chủ kiểm tra.
5. Bấm **Đóng phiên** sau khi hết phiếu chờ/đang gọi/đang tiếp nhận. Nếu bị
   báo còn phiếu, xử lý hoặc hủy đúng quyền rồi thử lại; không sửa DB bằng tay.
6. Sau khi đóng, có thể mở phiên mới. Số bắt đầu lại từ 1, lịch sử phiên cũ
   được giữ. Số giống nhau ở hai phiên không có nghĩa là cùng một phiếu.

## Khi có lỗi hoặc hai cửa sổ cùng thao tác

- Máy chủ từ chối vì trạng thái đã đổi: xem trạng thái đọc lại rồi quyết định
  thao tác tiếp. Không coi nội dung đang nhìn ở cửa sổ cũ là trạng thái mới nhất.
- Chưa nhận được xác nhận: thao tác có thể đã tới máy chủ. Đợi đối chiếu trạng
  thái; không bấm gửi liên tục. Khi còn lỗi đọc, kiểm tra kết nối rồi bấm
  **Tải lại phiên**. Giao diện cho thử lại sau khi hết chờ, không cần tải lại
  toàn bộ trang chỉ để bỏ trạng thái đang gửi.
- Hết phiên đăng nhập hoặc tài khoản đổi ở tab khác: đăng nhập lại. Không dùng
  tài khoản người đại diện để vận hành phiên.

Hai cửa sổ nhân viên được phép xem cùng phiên; máy chủ quyết định kết quả.
Không có nút ép đóng khi còn phiếu hoạt động.
