# Kiểm tra đột biến cho ma trận 3.4

Mục đích: chứng minh các ca AM-01 đến AM-09 bắt được lỗi quyền thật, không chỉ đạt vì không có gì để bắt.
Cách làm: với từng đột biến, sửa tạm một chỗ trong mã nguồn server, chạy
`node --test tests/integration/patient-access.test.js`, ghi các ca chuyển đỏ, rồi hoàn lại tệp nguồn.
Sau khi chạy xong `git status` chỉ còn tệp kiểm thử và tài liệu thay đổi; không tệp nguồn server nào bị giữ lại sửa.

Môi trường: Node v22.23.5, PostgreSQL 16.16, main nền `8d6f03b`.

| # | Đột biến (sửa tạm) | Ca chuyển đỏ |
| --- | --- | --- |
| M1 | `hasAccess` luôn trả true (quyền theo hồ sơ) | MX-01, MX-03, SW-01, AM-02, AM-03, AM-04, AM-05, AM-06, AM-07, AM-08 |
| M2 | Quầy: bỏ cả `requireStaff` ở router và kiểm tra vai trò trong service | MX-01, AM-01, AM-04, AM-05 |
| M3 | Phiên: bỏ `requireStaff` ở cả ba route ghi và kiểm tra vai trò trong service | AM-09 |
| M4 | `GET /sessions/current` không cần đăng nhập | AM-08 |
| M5 | Truy vấn và DTO phiếu thêm `issued_by_user_id`, `request_id` | AM-08 |
| M6 | Bảng công khai thêm `patientId` vào phiếu đang gọi | AM-08 |
| M7 | Bỏ kiểm tra Origin | AM-06 |
| M8 | Xác thực giữ vai trò trong phiên thay vì đọc lại từ CSDL | SW-01, AM-04 |
| M9 | Hủy phiếu: lỗi từ kiểm tra quyền không còn được chuyển thành 403 | MX-01, MX-03, SW-01, AM-02, AM-03, AM-04, AM-05 |

Kết quả: cả 9 đột biến đều làm ít nhất một ca chuyển đỏ.

Giới hạn cần biết: quầy và phiên có hai lớp kiểm tra STAFF (middleware ở route và kiểm tra trong service). Khi chỉ
gỡ MỘT lớp, các ca vẫn xanh vì lớp còn lại chặn; đã thử với router quầy, service quầy và route dừng phiên. Các ca này
phát hiện khi mất cả hai lớp, không phát hiện việc mất riêng một lớp. Đó là thiết kế phòng thủ nhiều lớp, không phải lỗi.
