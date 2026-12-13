# 3.12 — Đối chiếu bản main đã ghép

## Phiên bản

Main kiểm tra: f7f0500af4d3a4e1f748e41d8154bb93c19fa19d. Đã thấy đúng SHA này trên màn hình GitHub và đối chiếu API GitHub trong đợt review. PR #55/#57 của Đạt đã merge; PR #70/#71 của Hoàng Anh còn mở. Bản kiểm này không bao gồm bộ test bổ sung 3.10 hoặc tài liệu 3.11 đang chờ merge.

Ngày 13/12/2026 (Asia/Bangkok), Node.js v26.13.0, PostgreSQL 18.6, Microsoft Edge 159.0.4402.55 qua Playwright. App React/Express và PostgreSQL thật. Mỗi bộ E2E dùng một DB tạm mới migrate/seed và được xóa sau chạy. T=60 giây; patient-cancel chờ thời gian thật. Dependencies cài sẵn được tái sử dụng sau khi đối chiếu nguyên nội dung lockfile (chuẩn hóa CRLF/LF), không phải một lượt cài sạch. Không sửa project D:\MediQueue hoặc DB của project gốc.

## Kết quả mới của đợt 3.12

| Nhóm | Passed | Failed | Skipped | Cancelled |
| --- | ---: | ---: | ---: | ---: |
| Client tests | 31 | 0 | 0 | 0 |
| patient-flow | 5 | 0 | 0 | 0 |
| patient-cancel | 1 | 0 | 0 | 0 |
| patient-isolation | 3 | 0 | 0 | 0 |
| auth-logout | 8 | 0 | 0 | 0 |

Client build: exit 0. Mỗi bộ test có exit 0; số đếm TAP có thể gồm ca cha. Không cộng client/unit và E2E thành tổng ca duy nhất.

Lệnh client: node --test --test-reporter=tap; build bằng Vite của dependency đã khóa. Lệnh E2E từ gốc repo, chạy riêng mỗi file trên app/DB thử mới:

```text
node --test --test-reporter=tap tests/e2e/patient-flow.spec.js
node --test --test-reporter=tap tests/e2e/patient-cancel.spec.js
node --test --test-reporter=tap tests/e2e/patient-isolation.spec.js
node --test --test-reporter=tap tests/e2e/auth-logout.spec.js
```

Thiết lập MEDIQUEUE_E2E_URL, MEDIQUEUE_E2E_DATABASE_URL, MEDIQUEUE_E2E_CHROMIUM và MEDIQUEUE_E2E_SHOTS cho môi trường riêng; Origin/proxy trỏ đúng API thử. Raw log nằm ngoài Git; file này là kết quả trích đã rà soát.

## Kết quả backend dùng lại có đối chiếu SHA

Toàn bộ server 345/345, fail/skip/cancelled 0, đã chạy độc lập ngày 13/12/2026 trong đợt review 2.12 trên cùng đúng main SHA ở trên, Node v26.13.0, PostgreSQL 18.6 và DB tạm riêng. Đây là bằng chứng dùng lại có kiểm tra nguồn, không phải lượt chạy server mới của 3.12.

Lệnh: node --test --test-reporter=tap --test-concurrency=4 từ server, với TEST_DATABASE_URL riêng. Số 371 trong nhánh 3.10/3.11 gồm thêm 26 test của suite mới; không thay số main 345 thành 371 khi #70 chưa merge.

## Điểm ghép được kiểm

- Hồ sơ/quyền và phiên thật -> cấp số -> xem phiếu -> gửi lại cùng requestId -> hủy WAITING.
- OPEN/STOPPED, tranh chấp khi quầy đã gọi, NO_SHOW sau T=60 thật, offline/phục hồi, audit và trạng thái phiếu theo spec.
- Đổi hồ sơ, logout liên tab và phản hồi cũ không làm lộ lại phiếu/tên/lỗi thuộc phạm vi trước; rep_b không đọc được phiếu P002.
- Main đã có header/UI chung mới; ảnh [sau đổi tài khoản](main-new-account-clean.png) và [màn hình người bệnh 390px](main-patient-390.png) là lượt chụp mới.

## Giới hạn và bàn giao

Chưa phải nghiệm thu bản main tương lai có #70/#71 hoặc bản phát hành cuối. Không có lượt cài sạch mới, đo tải, xác minh mọi trình duyệt/thiết bị thật, đo tương phản hay browser zoom 200% toàn trang. Giữ đầu việc UI chung #47 theo chủ phần đã giao. Trực/An cần kiểm lại đúng SHA cuối khi nhận đủ phụ thuộc.

