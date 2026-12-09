# Hướng dẫn vận hành quầy đăng ký

Áp dụng UI staff tại nhánh 3.17, nền main `f5b40d9`, cập nhật 09/12/2026.
Ảnh lấy từ ứng dụng thật trên DB thử với dữ liệu giả lập; không phải mẫu HTML.
Đăng nhập tài khoản nhân viên theo [README](../../README.md), mở `/staff`.

![Quầy trên desktop](../testing/evidence/3-17/ui/after-1440.png)

## Một lượt đăng ký

1. Trong **Phiên đăng ký**, bấm **Mở phiên** khi chưa có phiên. Đợi thông báo
   máy chủ xác nhận; không bấm liên tục. SessionPanel là phần quản lý phiên của An.
2. Người đại diện lấy số tại `/patient` ở cửa sổ đăng nhập riêng. Hàng chờ
   trên quầy tự cập nhật. Số hiển thị như 001 là số thứ tự 1, không phải ID người bệnh.
3. Khi quầy rảnh và có phiếu chờ, bấm **Gọi số tiếp theo**. Máy chủ chọn số
   theo FIFO; màn hình không tự tăng số. Nhãn **Đang gọi** xác định lượt cần tiếp nhận.
4. Nếu cần nhắc lại, bấm **Gọi lại**. Số giữ nguyên; thời gian chờ ghi vắng
   được tính lại từ lần gọi gần nhất.
5. Người bệnh đến quầy: bấm **Bắt đầu tiếp nhận**. Màn hình chuyển sang
   **Đang tiếp nhận** và hiện **Hoàn tất đăng ký**.
6. Sau khi đăng ký xong, bấm **Hoàn tất đăng ký**, đợi xác nhận và quầy rảnh
   trước khi gọi tiếp. Đây là hoàn tất đăng ký, **không có nghĩa đã khám xong**.

## Ghi vắng và kết thúc phiên

- Khi CALLED, dòng **Ghi vắng** cho biết thời gian còn lại từ lần gọi gần
  nhất. T mặc định 60 giây, lấy từ máy chủ. Nút khóa trước T; hết đếm ngược
  không tự đổi trạng thái. Máy chủ vẫn quyết định lần bấm có hợp lệ hay không.
- Khi cần ngừng nhận phiếu mới, bấm **Ngừng cấp số**. Các phiếu cũ vẫn gọi,
  tiếp nhận, hoàn tất hoặc ghi vắng được theo trạng thái hợp lệ.
- Chỉ bấm **Đóng phiên** khi đã xử lý hết phiếu chờ/đang gọi/đang tiếp nhận.
  Nếu báo còn phiếu, xử lý hết rồi thử lại; không có thao tác ép đóng.
- Dùng **Mở bảng gọi số ↗** để xem `/board` trong tab riêng; bảng này chỉ
  hiển thị số công khai, không chứa hồ sơ người bệnh.

## Khi có lỗi hoặc hai cửa sổ

- **Máy chủ từ chối**: đọc lý do và trạng thái đã tải lại. Cửa sổ khác có
  thể vừa thao tác; không coi snapshot cũ là trạng thái hiện hành.
- **Chưa nhận được xác nhận**: yêu cầu có thể đã tới máy chủ. Chờ đọc lại
  lượt hiện tại trước khi quyết định thử lại; không tự coi là thành công hoặc thất bại.
- **Dữ liệu có thể đã cũ**: các nút quầy bị khóa. Khôi phục mạng, bấm
  **Thử tải lại** hoặc đợi lần đồng bộ thành công. Không dùng số cũ để thao tác.
- Hết phiên đăng nhập/sai quyền: màn hình bỏ dữ liệu quầy. Bấm đăng nhập lại
  bằng tài khoản nhân viên. Người đại diện không được vận hành quầy.
- **Đăng xuất** ở header chung đưa về login và dừng polling. Nếu tab khác
  đổi tài khoản, tab cũ xóa dữ liệu và yêu cầu đăng nhập lại.

![Quầy trên điện thoại](../testing/evidence/3-17/ui/after-390.png)

Trên điện thoại, thứ tự vẫn là phiên → lượt hiện tại → hàng chờ. Nút chính
thay đổi theo trạng thái, nút gọi tiếp khi quầy bận vẫn hiện khóa kèm lý do.
Hướng dẫn phiên chi tiết: [session-guide](session-guide.md).
