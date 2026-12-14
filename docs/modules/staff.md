# Mô đun giao diện vận hành quầy

Chủ trì: Trần Quang Trung (TV5). Reviewer: Đặng Thành Đạt.
Cập nhật 05/12/2026 cho WBS 2.18 trên `main@f484d69`.

## Trạng thái tích hợp — 14/12/2026, WBS 3.18

UI quầy #53 và selector số hiển thị #58 đã merge; nền `--mq-*`, header,
skip-link/footer và board #61, login/logout #63 đều đã có trên main
`fa98daf`. Staff giữ layout riêng và dùng token chung được import một lần
ở `app/main.jsx`; không còn chờ bàn giao nền như snapshot 09/12 bên dưới.
SessionPanel/currentSession/onSessionChange, quy tắc server và DTO không đổi.

[Review bản ghép](../testing/reviews/3-18-integration-2026-12-14.md) ghi
54/54 E2E mới với API/DB thật và kiểm staff/header/SessionPanel responsive,
bàn phím, chữ 200%, offline/phục hồi. Đây là kiểm tra phạm vi staff, chưa
thay nghiệm thu cuối 3.20, báo cáo tải 3.19, cài sạch hay browser zoom.
Viền control chung còn theo #47/#68 của Trực/Hưng.

## Cập nhật UI 3.17 — 09/12/2026

Nhánh 3.17 lấy từ `main@f5b40d9`, mã UI `6122da1`, theo giao việc #47.
Bỏ header staff lặp; toolbar SessionPanel của An giữ nguyên, current/waiting
54%/46% và mobile một cột; số hiển thị tối thiểu ba chữ số, không đổi DTO.
Màu/spacing/font dùng `--mq-*` với fallback có scope theo chuẩn, chờ Trực
bàn giao shared tokens/primitives/header rồi kiểm lại bản ghép. Không tạo
token :root, không sửa App/routes, SessionPanel hoặc rule queue.

[Báo cáo và giới hạn kiểm tra 3.17](../testing/cases/3-17.md),
[hướng dẫn vận hành](../demo/staff-guide.md). 3.16 đã merge qua #40 và được
An nghiệm thu ngày 07/12; logout #37 cũng đã vào main. Nội dung 05/12 bên
dưới là lịch sử mô đun, các câu PR #37 còn mở không phải trạng thái hiện hành.

## Phiên bản đã tích hợp

- UI nền 1.16/1.17, [PR #18](https://github.com/laian2006/MediQueue/pull/18).
- Recall/start/complete 2.16, [PR #34](https://github.com/laian2006/MediQueue/pull/34),
  merge `4b1b2f8`; An nghiệm thu kỹ thuật theo [Issue #30](https://github.com/laian2006/MediQueue/issues/30).
- No-show/xung đột 2.17, [PR #36](https://github.com/laian2006/MediQueue/pull/36),
  merge `13e6f70`; An nghiệm thu theo [Issue #31](https://github.com/laian2006/MediQueue/issues/31).
- Đạt đã ghi kiểm tra sau merge ngày 03/12 ở [review 2.15](../testing/reviews/2-15-staff.md).
  Không diễn giải kiểm tra sau merge thành approve trước merge.

## Ranh giới và cấu trúc

`/staff` ghép `StaffPage` cùng `SessionPanel` của An từ feature sessions.
StaffPage truyền `currentSession` và `onSessionChange`; không sao chép nghiệp
vụ mở/ngừng/đóng phiên. Hoàng Anh giữ FIFO/vòng đời/ghi vắng ở server;
Hưng giữ quyền; Trực giữ khung và `http.js` dùng chung.

- `client/src/features/staff/StaffPage.jsx`: snapshot, tải lại/polling,
  khóa thao tác, thông báo và ghép panel phiên.
- `staff.api.js`: lớp gọi API thật qua `http.js`, gửi cookie và AbortSignal.
- `components/CurrentTicket.jsx`, `WaitingList.jsx`, `staff.css`: hiển thị số,
  trạng thái và bố cục; không hiện tên/mã hồ sơ/UUID trên quầy.
- `noShowTiming.js`: tính thời gian còn lại từ snapshot máy chủ.
- `mocks/`: chỉ dùng khi truyền API mock vào bản demo, không thay dữ liệu thật.

## Hợp đồng API đang dùng

Tiền tố `/api/v1`. Mọi API quầy cần STAFF. Chưa đăng nhập/hết hạn: 401
UNAUTHENTICATED; tài khoản thường: 403 FORBIDDEN. Envelope thành công `{data}`,
lỗi `{error:{code,message,details?}}`. Nguồn chuẩn: [OpenAPI](../api/openapi.yaml)
và `server/src/modules/queue/queue.routes.js`.

| API | Dữ liệu gửi / dữ liệu nhận |
| --- | --- |
| GET `/sessions/current` | `data` là phiên hoặc null |
| GET `/queue/waiting?sessionId=...` | `data.tickets`: WAITING theo thứ tự máy chủ |
| GET `/queue/current?sessionId=...` | `data.ticket` hoặc null; `noShowTimeoutSeconds`, `serverTime` |
| POST `/queue/call-next` | JSON `{sessionId}`; nhận Ticket đã được gọi |
| POST `/queue/tickets/{ticketId}/recall` | Không body/query; giữ ticketId/số, đổi lastCalledAt |
| POST `/queue/tickets/{ticketId}/start` | Không body/query; CALLED → REGISTERING |
| POST `/queue/tickets/{ticketId}/complete` | Không body/query; REGISTERING → COMPLETED |
| POST `/queue/tickets/{ticketId}/no-show` | Không body/query; CALLED đủ T → NO_SHOW |

COMPLETED nghĩa là **hoàn tất đăng ký**, không phải khám xong. OPEN và STOPPED
đều xử lý phiếu cũ; STOPPED không nhận cấp mới. Máy chủ từ chối đóng phiên khi
còn WAITING/CALLED/REGISTERING bằng ACTIVE_TICKETS_REMAIN.

## Trạng thái, lỗi và đồng bộ

- Chưa có phiên / chưa tải được / quầy bận / hàng rỗng: khóa Gọi số tiếp theo,
  ghi lý do bằng chữ. CALLED có start/recall/no-show; REGISTERING chỉ có complete.
- Cờ đang gửi ngăn bấm lặp hoặc gửi thao tác khác đồng thời. Mỗi lần thao tác
  đều đọc lại phiên, lượt hiện tại, hàng chờ, kể cả khi API từ chối.
- 409 COUNTER_BUSY, QUEUE_EMPTY, INVALID_STATE, NO_SHOW_TOO_EARLY: giữ thông
  báo từ chối và đọc lại trạng thái thật. UI không tự đổi phiếu để che lỗi.
- Mất phản hồi/5xx: báo chưa nhận xác nhận; thao tác có thể đã được commit.
  Chỉ phản hồi thành công mới tạo thông báo thành công.
- Polling 3 giây; bỏ lượt nếu lần đọc/gửi trước chưa xong. `loadSeq` bỏ phản
  hồi cũ; khi một lần đọc lỗi, hủy request còn lại và đợi kết thúc trước lượt mới.
- Mất mạng giữ snapshot kèm cảnh báo/thời điểm, khóa thao tác quầy; tải lại
  hoặc polling thành công mới phục hồi. 401/403 xóa snapshot được bảo vệ.
- Rời trang hủy đọc đang chờ, vô hiệu phản hồi muộn và dừng các timer.

T mặc định **60 giây**; nguồn `lastCalledAt`, `noShowTimeoutSeconds` và
`serverTime`. UI hiển thị ước lượng theo offset đồng hồ khi nhận phản hồi,
cập nhật mỗi giây. Độ trễ mạng/snapshot và điều tiết timer của trình duyệt có
thể làm lệch ước lượng; không có cam kết sai lệch tối đa một giây. Server dùng
đồng hồ PostgreSQL để quyết định; recall tính lại T. Hai cửa sổ vẫn có thể
bấm trên snapshot cũ và phải xử lý 409 đúng.

## Kiểm tra và bàn giao

- [1.17](../testing/cases/1-17.md), [2.16](../testing/cases/2-16.md),
  [2.17](../testing/cases/2-17.md) lưu lịch sử tự kiểm tra.
- Kết quả kiểm tra lại 05/12 và bộ đa trình duyệt nằm ở
  [nhánh 3.16](https://github.com/laian2006/MediQueue/blob/task/3.16/docs/testing/cases/3-16.md);
  đó là nhánh bàn giao riêng, chưa mặc nhiên có trên main.
- Trạng thái hồ sơ, review phần Trực và FF còn lại ở [2.18](../testing/cases/2-18.md).
- 3.17 bắt đầu 07/12: sửa lỗi được xác minh, hướng dẫn vận hành bằng ảnh thật,
  hồi quy sau khi các API liên quan merge. Không đổi nghiệp vụ server trong staff UI.

Giao diện logout liên tab của Hưng ở [PR #37](https://github.com/laian2006/MediQueue/pull/37)
đang chờ ghép tại thời điểm đối chiếu. Chưa nhận thay đổi đó vào bản mô tả
đã tích hợp này; cần review và hồi quy riêng khi nhận bàn giao.
