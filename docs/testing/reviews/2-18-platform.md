# 2.18 — Review kỹ thuật mã platform đang tích hợp

Phạm vi review của Trần Quang Trung đối với phần Phan Trung Trực; thực hiện
bằng trợ lý AI ngày 05/12/2026. Đối tượng `main@f484d69`, **không phải approve
một bàn giao 2.19/2.20 chưa có**. Không thay reviewer hoặc sửa mã của Trực.

## Đọc mã và đối chiếu

- `server/src/modules/audit/append-ticket-event.js`: nhận client giao dịch
  của caller, validate UUID/action/status, INSERT trả lại actor/thời điểm do
  DB ghi; helper không tự commit hoặc nuốt lỗi.
- `server/src/shared/db/transaction.js`, issue/cancel và queue services:
  thao tác nghiệp vụ dùng client của withTransaction; khóa phiên trước phiếu;
  append sự kiện cùng giao dịch. Mã quy định đủ bảy action ISSUED, CALLED,
  RECALLED, STARTED, COMPLETED, CANCELLED, NO_SHOW.
- `public-board.dto.js`: allowlist hai cấp, chỉ currentTicket.number/status,
  waitingNumbers, updatedAt; route công khai no-store. Không spread Ticket
  hoặc trả UUID, tên, patientId, sessionId.
- `public-board.polling.js`: chỉ lên lịch lượt mới sau khi lần trước kết
  thúc, cleanup abort và bỏ callback muộn. PublicBoardPage giữ dữ liệu kèm
  cảnh báo khi lỗi rồi bỏ cảnh báo sau lần đọc thành công.

## Thực thi độc lập

Windows, Node 24.22.3, PostgreSQL 18.6, Chrome 158.0.8127.89. DB app thử mới,
migration 001–004, seed giả; API localhost:3007, client localhost:5177, origin
và proxy tương ứng. Không reset DB phát triển hoặc thay API/schema.

1. Chạy `node --test --test-reporter=tap tests/e2e/public-board-flow.spec.js`
   với MEDIQUEUE_E2E_URL và MEDIQUEUE_E2E_CHROMIUM trỏ Chrome đã cài.
   **1/1 đạt, không fail/skip**. Hai phiếu tạo bằng UI patient, gọi bằng UI
   staff; board tự cập nhật 001/[002]; GET công khai khớp chính xác allowlist,
   không tạo auth cookie.
2. Trên board đang hiển thị 001, ngắt mạng bằng Playwright setOffline(true):
   xuất hiện cảnh báo dữ liệu cũ và giữ 001. Bật lại mạng: cảnh báo tự mất,
   không reload trang. **Đạt**; [log](../evidence/2-18/board-network.txt),
   [offline](../evidence/2-18/board-offline.png),
   [phục hồi](../evidence/2-18/board-recovered.png).
3. Backend 319/319, client 20/20, build đạt trong lần chạy
   [3.16](https://github.com/laian2006/MediQueue/blob/task/3.16/docs/testing/cases/3-16.md).
   Backend có ca rollback audit/counter và board thật trong
   `server/tests/integration/public-board-flow.test.js`, ca privacy trong
   `public-board.test.js`; client có test polling không chồng và cleanup.
   Tham chiếu đúng bằng chứng lần chạy đó, không nhận là lần chạy mới cho 2.18.

Log E2E: [public-board-flow.tap](../evidence/2-18/public-board-flow.tap).
Kịch bản offline được chạy bằng automation riêng trong phiên review, không
phải một bộ test mới đã ghép vào framework của Trực. Không suy ra p95, độ trễ
≤5 giây dưới tải hoặc đã kiểm tra cài sạch từ kết quả này.

## Nhận xét và phần cần bàn giao

Không phát hiện lỗi chặn trong mã và các ca nêu trên. Các kiểm tra này là
bằng chứng kỹ thuật của bản main hiện tại, chưa đủ kết luận Done 2.19/2.20:

- Trực xác nhận commit/đầu ra 2.19, ma trận đủ action/actor/time/rollback,
  khác biệt với phần đã làm từ Sprint 1, rồi bàn giao Trung review.
- Trực chốt bản/lệnh/config và ca E2E nền lấy số → gọi → bắt đầu → hoàn tất;
  có thành viên cài sạch theo README và bằng chứng thực tế cho 2.20.
- Trung review đúng phần bàn giao, ghi nhận xét tại Issue #32/#33; An nghiệm thu.
  Chưa có hành động gửi nhận xét hoặc approve qua GitHub trong lần này.
- Giờ thực tế và sự kiện Sprint 2 chờ xác nhận; không suy ra từ log chạy tự động.
