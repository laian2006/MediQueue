# 3.19 · Thử tải bảng công khai

Chỉ chạy trên **cluster PostgreSQL thử ở máy cá nhân**. Bật track_commit_timestamp=on khi khởi động cluster để đọc được thời điểm commit thật của phiên bản dòng tickets. Tạo DB mới có tên kết thúc bằng _load cho mỗi lượt. Không dùng DB của người khác. Không cần thay schema.

1. Dùng Node 24, npm ci ở server và client, Playwright ngoài repo theo [hướng dẫn E2E](../README.md). Chạy migration và seed theo README trên DB vừa tạo.
2. Chạy API và Vite preview bản build cùng SHA. Đảm bảo proxy trỏ đến đúng API dùng DB này. Đặt CLIENT_ORIGIN trùng URL preview. Không dùng proxy trỏ ra mạng.
3. Từ gốc checkout chứa kịch bản, đặt các biến bên dưới. Ghi riêng SHA ứng dụng nếu chạy script từ checkout khác. Trường sha tự ghi là HEAD tại thư mục chạy lệnh.

~~~powershell
$env:MEDIQUEUE_E2E_URL = 'http://127.0.0.1:5139'
$env:DATABASE_URL = 'postgresql://USER:PASSWORD@127.0.0.1:55439/mq_load'
# Nếu không dùng Chromium đi kèm Playwright, đặt MEDIQUEUE_E2E_CHROMIUM tới file thực thi.
node tests/load/board.mjs > board.json
~~~

4. Kiểm exit code, đủ 5.000 mẫu, 8 thay đổi và thời gian 300 giây. Nếu lỗi chuẩn bị/ghi/đọc trạng thái, kiểm stderr và chạy lại trên DB mới. Nếu có lỗi đọc, p95 vượt 2.000 ms, UI vượt 5.000 ms hoặc mẫu bắt đầu ngoài cửa sổ đo, chương trình xuất JSON và trả mã lỗi.

Mỗi dòng logic trong samples gồm chỉ số client, vòng, thời điểm bắt đầu tính từ đầu lượt (ms), thời lượng (ms), lỗi hoặc null. changes ghi số, trạng thái DB, mốc quan sát và commit theo Unix ms, hiệu làm tròn ms. Không có cookie, khóa hay ID người bệnh trong dữ liệu đầu ra. Xem [kết quả](../../docs/testing/load-report.md).
