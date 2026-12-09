# Bằng chứng sửa lỗi phiên 3.2 / bug #45

07/12/2026, Node 26.13.1, PostgreSQL 18.6, Chromium/Playwright, Windows.
Đọc log trước/sau riêng, không cộng ca tái hiện lỗi vào số ca đạt.

- `session-timeout-before.txt`: cố ý giữ request đọc/ghi trên bản chưa sửa;
  hai ca con timeout 14 giây, Node báo 0/3 (kể cả cha). Đây là bằng chứng lỗi.
- `session-timeout-after.txt`: cùng nội dung test sau sửa, 3/3 đạt. Đọc treo
  mở lại nút tải lại; ghi treo không báo thành công hoặc tự gửi lại, lượt đọc
  đối chiếu có hạn chờ riêng rồi cho người dùng chủ động thử lại.
- `session-regression.txt`: hồi quy luồng phiên và hai phiên UI liên tiếp.
- `client-tests.txt`, `client-build.txt`: kiểm tra client và bản build.
- `prerequisite-main-session-api.txt`: 39/39 trên main sau ghép 3.1, trước
  khi nhận nhánh bug/45; không nhận đó là test mới của bản sửa client.
- `main-backend.txt`, `main-recovery.txt`, `main-queue-T60.txt`,
  `main-session-flow.txt`: kiểm tra lại chính main sau sửa tại c5a09d1;
  lần lượt 336/336, 3/3, 4/4 (chờ T=60 thật), 9/9, không fail/skip.

Mỗi E2E dùng DB app thử mới; DB backend test tách riêng. Request bị giữ ở
trình duyệt để mô phỏng không phản hồi; không chỉnh dữ liệu nghiệp vụ bằng SQL.
Tín hiệu hủy khi rời màn hình giữ nguyên. Giờ thực tế chưa được cung cấp.
