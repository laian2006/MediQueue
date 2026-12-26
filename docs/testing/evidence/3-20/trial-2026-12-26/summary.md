# Bản ghép thử ngày 26/12/2026

Chạy bằng Codex trên máy cục bộ, phục vụ review #78. Đây là mã ghép thử với một dòng CSS mô phỏng phần của Hưng. Không phải SHA main đã nghiệm thu.

## Tái lập mã đã chạy

Từ checkout sạch chứa các commit sau, thực hiện trong worktree tạm. Thứ tự lần lượt là #78, #49, #76, #77 và #79.

~~~bash
git switch --detach dd9ae4032443722d2e5ce3e2cb263fdcb364c90b
git merge --no-ff -m "Local rehearsal" c5261d05731b1c0556e49a122752e0a8ef9ed170 7e27b01f50a7778539f5a92cf745516333760efe c847003dd34566e54bb951b115451da901fdc6fa 33a2b92f69d0ab7f408b2b8295ed205f1172c86b
~~~

Trong client/src/features/auth/auth.css, chỉ thay màu #8499a4 của viền .login-form input bằng var(--mq-control-border, #7a8f9a). Sau git add tệp này, git write-tree phải cho 5cdaf61a2fbb743ed4f5b684b7df8b6eb79457ba. Commit cục bộ f24039e chỉ dùng để chạy thử. Nhánh của Hưng và main giữ nguyên.

## Kết quả

Dùng môi trường và lệnh như [báo cáo 3.20](../../../final-report.md). Cài npm ci hai package trong worktree mới. Tách DB app, DB backend rỗng và DB từng bộ E2E. Chạy migration 001–004, seed 001 cho DB app và từng bộ. Tối đa ba bộ song song, staff-conflict dùng T=8 giây, còn lại T=60. [Log ghép theo tên tệp](results.txt) đã rút gọn đường dẫn máy.

Backend 371/371, client 31/31, build đạt. Tổng E2E 81/81 gồm cả test cha, 0 fail, 0 skip. Không cộng vào lượt cũ trên 28855fc.

| Bộ E2E | Đạt |
| --- | ---: |
| auth-logout | 8 |
| integration-ui | 9 |
| patient-cancel | 1 |
| patient-flow | 5 |
| patient-isolation | 3 |
| public-board-flow | 1 |
| session-flow | 9 |
| session-queue-flow | 4 |
| session-recovery | 3 |
| sprint-2-integration | 1 |
| staff-conflict | 11 |
| staff-flow | 15 |
| staff-lifecycle-flow | 11 |

Đã kiểm tình huống Gọi lại trả muộn sau đăng xuất, luồng hai phiếu của #49 và viền đăng nhập trên cùng bản ghép. Zoom Chrome dùng hai cấu hình 100% và 200%, kiểm chiều rộng năm route ở trạng thái ban đầu.

## Còn chờ

Trung đã duyệt #49. Cần An nghiệm thu #33, review và ghép #76, Hưng bàn giao bản sửa chính thức, xác nhận các phụ thuộc và chạy lại trên main cuối. Không đo lại tải ở lượt này. Số liệu #77 vẫn thuộc 28855fc.
