# Review 3.14 — Giao diện người bệnh và hướng dẫn

## Nguồn và phạm vi

- Reviewer phụ trách theo WBS: Hồ Sỹ Hoàng Anh; trợ lý thực hiện đợt đối chiếu này theo yêu cầu của tác giả.
- Runtime nhánh task/3.14 tại 9adf5cd128cd61e57a7b87a0e5105459ff646740.
- [PR #57](https://github.com/laian2006/MediQueue/pull/57) đã merge ngày 09/12/2026, merge commit 92452bb0babf2f1e173705f695a4388b19202f06.
- Đọc diff PatientPage.jsx, TicketCard.jsx, patient.css, hướng dẫn patient-guide và báo cáo/ảnh của Đạt. Không nhầm bằng chứng cũ với lượt chạy mới.

## Nhận xét từ code và tài liệu

- Thay đổi UI bỏ header patient trùng, bố cục desktop/mobile, nhãn phiên, badge và nút hủy; logic lấy/hủy/đổi hồ sơ không bị thay bằng logic trình bày.
- Số đệm ba chữ số chỉ ở render; accessible name vẫn dùng number thật. API, requestId, quyền, transaction và audit không đổi.
- TicketCard chỉ trình bày trạng thái máy chủ; COMPLETED vẫn là hoàn tất đăng ký.
- Hướng dẫn người bệnh mô tả chọn hồ sơ, gửi lại cùng thao tác, hủy WAITING, mất mạng và đăng xuất; ảnh là dữ liệu demo.

## Kiểm tra độc lập mới

Ngày 13/12/2026 (Asia/Bangkok), Node.js v26.13.0, PostgreSQL 18.6, Microsoft Edge 159.0.4402.55 qua Playwright. App React/Express và PostgreSQL thật. Mỗi bộ E2E dùng một DB tạm mới migrate/seed và được xóa sau chạy. T=60 giây; patient-cancel chờ thời gian thật. Dependencies cài sẵn được tái sử dụng sau khi đối chiếu nguyên nội dung lockfile (chuẩn hóa CRLF/LF), không phải một lượt cài sạch. Không sửa project D:\MediQueue hoặc DB của project gốc.

**Nguồn test phụ thuộc:** snapshot 3.14 không chứa patient-isolation.spec.js từ #55. Ba spec còn lại dùng nguyên bản nhánh 3.14. Để kiểm ca cô lập theo phụ thuộc 3.13, lấy riêng spec patient-isolation nguyên bản từ commit 13b39178f6964686db9928ad8acf46297f4245a7 vào bản sao thử; runtime 3.14 giữ nguyên. Không tuyên bố file đó vốn nằm trên nhánh 3.14.

| Nhóm | Passed | Failed | Skipped | Cancelled |
| --- | ---: | ---: | ---: | ---: |
| Client tests | 31 | 0 | 0 | 0 |
| patient-flow | 5 | 0 | 0 | 0 |
| patient-cancel | 1 | 0 | 0 | 0 |
| auth-logout | 8 | 0 | 0 | 0 |
| patient-isolation | 3 | 0 | 0 | 0 |

Client build: exit 0. Mỗi bộ test có exit 0; số đếm TAP có thể gồm ca cha. Không cộng client/unit và E2E thành tổng ca duy nhất.

Lệnh client: node --test --test-reporter=tap; build bằng Vite của dependency đã khóa. Lệnh E2E từ gốc repo, chạy riêng mỗi file trên app/DB thử mới:

```text
node --test --test-reporter=tap tests/e2e/patient-flow.spec.js
node --test --test-reporter=tap tests/e2e/patient-cancel.spec.js
node --test --test-reporter=tap tests/e2e/patient-isolation.spec.js
node --test --test-reporter=tap tests/e2e/auth-logout.spec.js
```

Thiết lập MEDIQUEUE_E2E_URL, MEDIQUEUE_E2E_DATABASE_URL, MEDIQUEUE_E2E_CHROMIUM và MEDIQUEUE_E2E_SHOTS cho môi trường riêng; Origin/proxy trỏ đúng API thử. Raw log nằm ngoài Git; file này là kết quả trích đã rà soát.

## Lượt dựng môi trường và cách xử lý

Lượt đầu API test dùng cổng 5432 bị trùng dịch vụ PostgreSQL; app không sẵn sàng nên các E2E chưa chạy. Đổi sang cổng API thử 15432 và dùng DB mới để chạy lại. Sau đó ca isolation báo thiếu spec phụ thuộc; đã lấy đúng spec từ 3.13 và chạy riêng lại thành công. Các lỗi setup này không được tính là test ứng dụng đã chạy hoặc lỗi runtime của Đạt; không sửa runtime để vượt qua chúng.

## Kết luận và giới hạn

Không tái hiện lỗi chặn chức năng ở các ca đã chạy sau chuẩn bị đúng môi trường. Nhận xét giới hạn cũ về header khi tăng chữ và token control chung đã được ghi nhận trong #47/tài liệu leader; không nhận là phát hiện mới thuộc patient, cũng không tuyên bố toàn bộ khả năng truy cập đã đạt. Đợt này không đo lại mọi breakpoint, browser zoom 200%, tương phản hoặc trình duyệt khác.

[Ảnh NO_SHOW trên bản nhánh 3.14, màn hình nhỏ](branch-3-14-no-show-mobile.png). Phần main sau ghép header/tokens được kiểm riêng trong main-integration.md. Chưa gửi review/comment hoặc thay đổi trạng thái PR trên GitHub.

