# Mẫu UI MediQueue hiện hành

[Thiết kế chung tại đường dẫn cũ](../architecture/shared-design-v1.0.md#thiết-kế-ui-thống-nhất) là nguồn quy định duy nhất. Cập nhật ngày 09/12/2026; giao việc và phản hồi tại [Issue #47](https://github.com/laian2006/MediQueue/issues/47).

Mở [ui-reference.html](ui-reference.html) cùng [ui-reference.css](ui-reference.css) trên máy để chuyển giữa năm màn hình và bốn trạng thái. Đây là mẫu trình bày, không kết nối API; các số/hồ sơ chỉ minh họa và mỗi trang là một trạng thái độc lập. Thanh điều khiển mẫu không đưa vào sản phẩm thật.

## Trang chủ do Trực phụ trách

![Trang chủ desktop](previews/home-desktop.png)

[Xem ảnh mobile](previews/home-mobile.png)

## Đăng nhập do Hưng phụ trách

![Đăng nhập desktop](previews/login-desktop.png)

[Xem ảnh mobile](previews/login-mobile.png)

## Người bệnh do Đạt phụ trách

![Người bệnh desktop](previews/patient-desktop.png)

[Xem ảnh mobile](previews/patient-mobile.png)

## Vận hành quầy do Trung phụ trách và phiên do An phụ trách

![Vận hành quầy desktop](previews/staff-desktop.png)

[Xem ảnh mobile](previews/staff-mobile.png)

## Bảng gọi số do Trực phụ trách

![Bảng gọi số desktop](previews/board-desktop.png)

[Xem ảnh mobile](previews/board-mobile.png)

Các SVG tại đường dẫn wireframe patient/staff cũ đã được ghi đè bằng ảnh từ mẫu này để không gãy liên kết. Không chỉnh ảnh/SVG trực tiếp rồi tạo mẫu khác; sửa mẫu HTML/CSS, đối chiếu chuẩn và xuất lại ảnh. Giữ nguyên ảnh test lịch sử trong docs/testing/evidence; ảnh mới của sản phẩm thực tế lưu theo WBS/SHA và phân biệt với mẫu thiết kế.
