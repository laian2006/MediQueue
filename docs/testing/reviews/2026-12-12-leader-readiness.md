# Đối chiếu nghiệm thu của An — 12/12/2026

WBS 3.3, nhánh `task/3.3-r2`. Baseline `7cf6d5a3aff0f2ff142329c5cb1d6fa493aab278`.
Đây là checkpoint của leader, chưa phải báo cáo phát hành cuối thuộc 3.20.

## PR và nguồn mới

- #64, head `8138375a788987170701442a8d5954c401b2143d`: docs-only, 5 tệp,
  không đổi runtime/API/schema/deps; `git diff --check` đạt. An đã đối chiếu
  review Hưng #19 và log Đức Anh ở #33. Request changes vì câu trả lời thứ
  tự kiểm tra POST /tickets không khớp source/API; xem mục đối chứng bên dưới.
- #49 head `6c6d22de30091b42534052bb9a656557db1bb18f` vẫn Draft. Không approve,
  chuyển Ready hoặc merge thay tác giả trong lượt này.
- [Log Đức Anh tại #33](https://github.com/laian2006/MediQueue/issues/33#issuecomment-7625300991)
  ngày 11/12 đã có: clone/DB mới đúng `f5b40d9`, Node 24.24.0, npm 11.21.3,
  PostgreSQL 18.6, npm ci/migrate/seed, backend 336/336, client 31/31, build.
  Không chạy E2E hoặc dev/preview bằng tay; giờ khoảng 30 phút là tự báo.
  Log có lỗi Node 20 và mật khẩu DB sai ở lượt đầu; lượt hợp lệ là 22:20.
  Không yêu cầu chạy lại toàn bộ chỉ vì chưa cập nhật bảng theo dõi.

## Môi trường kiểm tra mới của An

Windows, Node 26.13.1, PostgreSQL 18.6, Chromium headless 159.0.8154.6 qua
Playwright. Checkout mới đúng baseline, cả client/server chạy **npm ci** từ
lockfile, không dùng junction/node_modules của checkout cũ. Không sửa package
hay lockfile. Log npm ci không báo lỗ hổng ở thời điểm chạy; không suy thành
đánh giá an toàn toàn hệ thống.

PostgreSQL thử riêng trên 127.0.0.1:55449. DB backend test mới và public rỗng;
mỗi bộ E2E dùng một DB app mới, migrate 001–004 và seed 001 bằng runner thật.
Không đọc/sửa/reset DB phát triển 5432, không đổi timestamp/trạng thái bằng
SQL để rút ngắn E2E. App thử dùng T=60 giây, Vite cổng 55674 và Express cổng
tạm; không chiếm cổng web người dùng.

## Kết quả

- npm ci cả client/server đạt; client **31/31**, production build đạt.
- Backend đầy đủ **345/345**, không fail/cancel/skip, trên DB test riêng mới.
- E2E **28/28**, không fail/cancel/skip: session-flow 9/9, session-recovery
  3/3, session-queue-flow 4/4 (chờ T=60 thật), auth-logout 8/8,
  patient-isolation 3/3 và public-board-flow 1/1.
- [Log và summary có SHA-256](../evidence/3-3/2026-12-12/) gồm npm ci,
  backend/client/build, từng bộ E2E và bốn đối chứng validation/auth.
  Checksum tính trên Git blob (UTF-8/LF); không so trực tiếp với bytes CRLF
  của working tree Windows vì Git có thể tự đổi cách xuống dòng khi checkout.
- Đây là các kết quả trên cùng baseline có đầy đủ UI mới. Không nhận 28 ca
  này thành toàn bộ mọi bộ E2E trong repo, thử tải hoặc cài sạch máy khác.

## Đối chứng thứ tự kiểm tra POST /tickets

Đọc `server/src/app/app.js`, `ticket.routes.js` và `ticket-issue.service.js`:
Origin/JSON parser nằm trước router; với JSON hợp lệ, authenticate và
requireRepresentative chạy trước validation nội dung và PatientAccess.

Bốn yêu cầu thật trên app thử mới, Origin đúng:

- Không đăng nhập, body `{}`: **401 UNAUTHENTICATED**.
- STAFF, body `{}`: **403 FORBIDDEN**.
- rep_a, body `{}`: **400 VALIDATION_ERROR**.
- Không đăng nhập, JSON sai cú pháp `{`: **400 VALIDATION_ERROR** từ parser chung.

Vì vậy #64 không được ghi mọi kiểm tra đầu vào luôn trước xác thực. Yêu cầu
tác giả sửa phần ghi nhận thực tế, giữ đề xuất lịch sử; không đổi code đang
đúng để khớp câu mô tả. Bốn đối chứng này là ca kiểm tra bổ sung của An,
không cộng vào số test trong các tệp E2E/backend.

## Giới hạn nghiệm thu

- Không nhận lượt kiểm này thành đầu ra 3.10/3.11 của Hoàng Anh, 3.19/3.20
  của Trực hoặc approval của reviewer khác.
- Cài dependency/DB mới trong checkout Git mới là bước kiểm tái dựng cục bộ;
  không phải thử trên máy thứ hai hoặc đã chạy mọi lệnh dev/preview thủ công.
- Không có số đo tải/p95/độ trễ cuối, chưa kiểm mọi trình duyệt/thiết bị hoặc
  chuẩn khả năng truy cập. Màu viền control hiện tại còn góp ý nhỏ đã công bố.
- Chưa duyệt release/tag hoặc đóng toàn Sprint 2/3. Nguồn checklist hiện hành:
  [Sprint 3](../../sprints/sprint-3.md). Giờ thực tế của An chưa được cung cấp.
