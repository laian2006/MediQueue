# Review kỹ thuật phần quầy trong nhiệm vụ 2.15

Thực hiện cho Đặng Thành Đạt theo vòng review Đạt → Trung; ngày 03/12/2026.
Đối tượng: [2.16 / PR #34](https://github.com/laian2006/MediQueue/pull/34)
và [2.17 / PR #36](https://github.com/laian2006/MediQueue/pull/36).
Hai PR đã merge trước lần kiểm tra này. Đây là kiểm tra sau merge, không phải
bằng chứng Đạt đã approve trước merge hay tham dự một buổi review/demo.

## Nền và phạm vi đọc mã

`main@13e6f70`; chạy app ở bản ghép `task/2.14@9fe3ca5`. Đã đối chiếu diff:
server, feature staff và hai bộ E2E quầy giống hệt main, chỉ feature patient
và bằng chứng 2.14 khác. Không sửa mã của Trung.

Đọc `StaffPage.jsx`, `staff.api.js`, `noShowTiming.js`, các ca 2.16/2.17,
đối chiếu với `queue.routes.js` và trạng thái API thật:

- recall/start/complete/no-show gửi đúng endpoint theo ticketId, không body/query.
- Nút theo CALLED/REGISTERING; cờ đang gửi ngăn gửi lặp và đổi thao tác cùng lúc.
  Chỉ báo thành công khi có phản hồi thành công; lỗi/không xác nhận đều đọc lại.
- Snapshot cũ không ghi đè lượt đọc mới (loadSeq); cleanup abort request và dừng timer.
  Mất mạng giữ dữ liệu cũ, khóa thao tác; 401/403 bỏ dữ liệu được bảo vệ.
- T lấy từ server; đếm lại theo lastCalledAt sau recall. Server vẫn quyết định
  NO_SHOW_TOO_EARLY/INVALID_STATE, UI không tự đổi trạng thái khi hết đồng hồ.
- SessionPanel vẫn được truyền currentSession/onSessionChange; STOPPED tiếp tục
  xử lý phiếu cũ, không đổi nghiệp vụ phiên của An.

## Thực thi độc lập

Node 24.22.2, PostgreSQL 18.6, Chrome + Playwright. DB app thử riêng đã
migrate/seed, xóa chỉ phiên/phiếu/sự kiện giả giữa hai bộ; server T=8 giây,
test đọc T từ API (không UPDATE thời gian bằng SQL).

```powershell
# App và API thật đã chạy, mỗi bộ dùng DB thử sạch.
node --test tests/e2e/staff-lifecycle-flow.spec.js
node --test tests/e2e/staff-conflict.spec.js
```

Log nguyên bản: [2.16](../evidence/2-15/staff-lifecycle-flow.txt),
[2.17](../evidence/2-15/staff-conflict.txt).
Kết quả: 2.16 đạt 11/11 và 2.17 đạt 11/11, không fail/skip.
Không dùng kết quả tự báo của tác giả thay lần chạy này.

2.16 kiểm tra gọi lại, bắt đầu/hoàn tất, bấm đúp chỉ gửi một request, cửa sổ cũ
nhận 409, quyền đại diện 403, mất phản hồi không báo hoàn tất giả, STOPPED và 360 px.
2.17 kiểm tra chưa đủ T, recall đặt lại T, hai cửa sổ, tranh start/no-show,
chặn đóng khi còn phiếu, xử lý hết rồi đóng phiên, request ghi vắng bị ngắt
không được báo thành công giả và gửi lại sau khi khôi phục đường truyền.

Backend trên DB test trống riêng đạt 319/319; frontend 20/20 và build đạt
trong lần tích hợp 2.14. [Bằng chứng 2.14](https://github.com/laian2006/MediQueue/tree/task/2.14/docs/testing/evidence/2-14).

## Ghi nhận môi trường và giới hạn

API-14 trong tickets.api.test.js cố ý đổi tên bảng tickets. Nếu TEST_DATABASE_URL
trỏ tới DB app có public.tickets, search_path của test có thể rơi xuống bảng public
và trả 404 thay vì lỗi 500 mong đợi. Đã tái hiện, sau đó tách DB test trống và
chạy đủ 319/319. Đây giải thích được kết quả 317/319 trong tài liệu 2.16/2.17;
không cần sửa nghiệp vụ hoặc giảm assertion để đạt.

Kết luận trong phạm vi đọc mã và các luồng tự động đã chạy: không phát hiện lỗi
chặn bàn giao phần quầy. Chưa kiểm thử tay bởi người dùng thật, chưa nghiệm thu
đa trình duyệt, tải lớn hoặc giao diện logout chưa merge của Hưng. Không suy diễn
các hoạt động đó, giờ thực tế hay sự kiện sprint từ kết quả E2E.
