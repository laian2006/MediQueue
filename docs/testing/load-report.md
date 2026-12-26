# 3.19 · Đo tải bảng gọi số ngày 26/12/2026

[Ứng dụng 28855fc](https://github.com/laian2006/MediQueue/commit/28855fcfcbffb905c0ca6cbaa028a83933930d09) · [Dữ liệu gốc](evidence/3-19/28855fc/board.json) · [Chạy lại](../../tests/load/README.md) · [#67](https://github.com/laian2006/MediQueue/issues/67)

**Đạt hai mục tiêu trong lượt thử cục bộ.** Đây là phép đo sơ bộ trong khi 2.20 còn chờ review #49 và nghiệm thu #33. Cần kiểm lại trên bản ghép sau phụ thuộc FS, Trung review và An nghiệm thu. Chưa xác nhận giờ công của Trực.

| Chỉ số | Thực đo | Mục tiêu |
| --- | ---: | ---: |
| GET hợp lệ | 5.000/5.000 | 50 client × 100 vòng |
| Lỗi HTTP, timeout hoặc payload | 0 (0%) | Ghi nhận toàn bộ |
| p95 GET | 91,02 ms | ≤ 2.000 ms |
| GET chậm nhất | 293,86 ms | Tham khảo |
| Commit đến board chậm nhất | 2.875 ms | ≤ 5.000 ms |

## Cấu hình

Bắt đầu 13:14:43 UTC, cửa sổ 300,033 giây. Windows 10.0.26100, i9-14900HX 32 luồng, RAM 16 GiB, Node 24.24.0, PostgreSQL 18.7, Chrome 159.0.8154.113 headless, Playwright 1.58.2. Cùng máy, loopback IPv4 qua Vite preview 5139 tới Express 3039, DB riêng có track_commit_timestamp, migration 001–004, seed 001. Mã build cục bộ 2be73d0 có cùng Git tree 98de42bf2ad2fe56f662a392b209fb1a0d45e6f4 với 28855fc được ghi ở cuối lượt. Máy đồng thời thực hiện công việc Git và soạn tài liệu.

50 client logic Node dùng chung pool HTTP, không đăng nhập, cùng bắt đầu mỗi đợt GET /api/v1/public/board cách nhau 3 giây. Độ trễ lịch tối đa 64,4 ms. Đo qua proxy từ lúc gọi fetch đến khi đọc và kiểm JSON, timeout 2.900 ms. p95 là mẫu thứ 4.750 sau sắp tăng. Đây là thời gian khứ hồi phía client, không tách riêng CPU máy chủ. Không cộng các lần đọc của Chrome hay thao tác ghi vào 5.000 mẫu.

## Độ trễ giao diện

staff_01 và rep_a đăng nhập qua API ở hai context riêng trước lúc đo. Mở một phiên. Lần lượt cấp P001, P002, mỗi lần gọi, bắt đầu và hoàn tất trước phiếu kế tiếp. Một Chrome ẩn danh mở /board, tự polling sau mỗi phản hồi 3 giây. Playwright chờ số mới trong hàng, số trên quầy, tiêu đề đăng ký, rồi thông báo quầy trống. Lấy thời điểm thấy DOM trừ pg_xact_commit_timestamp(xmin) của đúng dòng và trạng thái, cùng đồng hồ máy. Số đo bao gồm polling và chi phí quan sát.

| Phiếu | WAITING | CALLED | REGISTERING | COMPLETED |
| --- | ---: | ---: | ---: | ---: |
| 001 | 2.327 ms | 2.823 ms | 312 ms | 1.322 ms |
| 002 | 824 ms | 1.294 ms | 2.325 ms | 2.875 ms |

Chỉ tám thay đổi, một trình duyệt quan sát, hàng chờ nhỏ. Kết quả chưa đại diện WAN, 50 trình duyệt có phiên đăng nhập riêng, tải ghi đồng thời hoặc dữ liệu lớn.
