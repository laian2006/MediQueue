# Review 3.13 — Kiểm thử người bệnh và cô lập tài khoản

## Nguồn và phạm vi

Reviewer phụ trách theo WBS: Hồ Sỹ Hoàng Anh. Đợt review được trợ lý thực hiện theo yêu cầu của tác giả; không tự ghi giờ lao động của tác giả.

- Nhánh được kiểm: task/3.13 tại 13b39178f6964686db9928ad8acf46297f4245a7.
- [PR #55](https://github.com/laian2006/MediQueue/pull/55) đã merge ngày 09/12/2026; merge commit 699ee7a40570492b1aed9f46db8a80b05f6d13d0.
- Đã đọc spec patient-isolation, báo cáo/evidence của Đạt và review An. Kết quả An/Đạt là nguồn lịch sử, không nhận là lượt chạy mới của Hoàng Anh. Lượt chạy dưới đây là kiểm tra độc lập mới trên đúng snapshot nhánh.
- Thay đổi chức năng của PR là thêm test, không sửa runtime/API/schema. Bốn spec và lockfile được đối chiếu với main; giao diện nhánh 3.13 là bản trước thay đổi trình bày 3.14.

## Nhận xét từ code

- Test giữ phản hồi API thật của hồ sơ P002 rồi giải phóng sau khi đổi hồ sơ/tài khoản; không mô phỏng dữ liệu trả về để tạo kết quả đạt giả.
- Kiểm xóa phiếu, tên hồ sơ và lỗi thao tác cũ; quan sát dừng polling sau khi rời phạm vi.
- Login rep_b chỉ có hồ sơ P001/P003; truy cập phiếu riêng P002 nhận 403 từ backend thật.
- Suite mới tập trung vào ranh giới hồ sơ/tài khoản; không tạo lớp xác thực hoặc state machine thứ hai.

## Kiểm tra độc lập mới

Ngày 13/12/2026 (Asia/Bangkok), Node.js v26.13.0, PostgreSQL 18.6, Microsoft Edge 159.0.4402.55 qua Playwright. App React/Express và PostgreSQL thật. Mỗi bộ E2E dùng một DB tạm mới migrate/seed và được xóa sau chạy. T=60 giây; patient-cancel chờ thời gian thật. Dependencies cài sẵn được tái sử dụng sau khi đối chiếu nguyên nội dung lockfile (chuẩn hóa CRLF/LF), không phải một lượt cài sạch. Không sửa project D:\MediQueue hoặc DB của project gốc.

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

## Kết luận và giới hạn

Không tái hiện phát hiện chặn chức năng trong phần code đã đọc và các ca đã chạy. Handoff kiểm thử phù hợp phạm vi 3.13; không suy thành mọi lịch tranh chấp, trình duyệt, thiết bị hoặc toàn task đã Done. Đợt này chỉ chạy Edge, không tuyên bố đã tự chạy Chrome. Review mới được lưu trong hồ sơ; chưa gửi review/comment dưới tài khoản người dùng lên GitHub.

Điểm ghép trình bày mới được kiểm riêng ở 3.14 và main. Giờ thực tế và sự kiện 3.12 chưa cung cấp.

