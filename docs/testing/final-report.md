# 3.20 · Báo cáo kiểm tra bản ghép ngày 26/12/2026

**Chưa chốt phát hành.** Mã ứng dụng [28855fc](https://github.com/laian2006/MediQueue/commit/28855fcfcbffb905c0ca6cbaa028a83933930d09) là main 6b3a94a cộng token của Trực. Kiểm tra bằng Codex. Còn lỗi tương phản input đăng nhập, [#75](https://github.com/laian2006/MediQueue/issues/75) đang có [PR #76](https://github.com/laian2006/MediQueue/pull/76) và các bước duyệt trong [checklist](../demo/release-checklist.md). Lượt này chưa thay lần nghiệm thu main cuối ở [#68](https://github.com/laian2006/MediQueue/issues/68).

## Bổ sung sau review của Trung

[Trung đã duyệt #49](https://github.com/laian2006/MediQueue/pull/49#pullrequestreview-6514743112), [tính lại số liệu tải](https://github.com/laian2006/MediQueue/issues/67#issuecomment-8094245879) và [kiểm thử trước bản ghép](https://github.com/laian2006/MediQueue/issues/68#issuecomment-8094270558). [Lượt ghép thử tiếp theo](evidence/3-20/trial-2026-12-26/summary.md) kiểm chung #49, #76, #77, #78, #79 và một dòng CSS tạm. Lượt này tách khỏi mã 28855fc bên dưới. Còn chờ An nghiệm thu #33 và Hưng bàn giao bản sửa chính thức.

## Tái lập

Clone mới task/3.20-r2 tại SHA trên. Dùng [README](https://github.com/laian2006/MediQueue/blob/28855fc/README.md), [migration](https://github.com/laian2006/MediQueue/tree/28855fc/database/migrations) và [seed](https://github.com/laian2006/MediQueue/tree/28855fc/database/seeds) cùng SHA. Windows 10.0.26100, Node 24.24.0, npm 11.6.2, PostgreSQL 18.7, Chrome headless 159.0.8154.113, Playwright 1.58.2 ngoài repo. Biến môi trường truyền trực tiếp, không dùng file .env. Đường dẫn máy trong log được rút gọn.

- [Cài sạch](evidence/3-20/28855fc/clean.txt) bằng npm ci hai package, DB app mới chạy migration 001–004 và seed 001. TEST_DATABASE_URL dùng DB mới trống riêng.
- [Server](evidence/3-20/28855fc/server.txt) 371/371 và [client](evidence/3-20/28855fc/client.txt) 31/31 qua npm test, không fail/skip. [Build](evidence/3-20/28855fc/build.txt) đạt.
- Chạy từng spec bằng node --test --test-reporter=tap theo [hướng dẫn](../../tests/README.md). Tối đa ba bộ song song, mỗi bộ dùng DB mới đã migrate/seed và API + Vite preview riêng trên loopback. staff-conflict dùng T=8 giây, các bộ khác T=60. Biến MEDIQUEUE_E2E_DATABASE_URL của patient-cancel trỏ DB của bộ đó.
- [Log của 11 bộ có sẵn](evidence/3-20/28855fc/) tổng 70/70 gồm cả test cha, 0 fail, 0 skip. Auth 8, patient 1+5+3, board 1, phiên 9+4+3, quầy 11+14+11. Không tính lại luồng của Trực/Trung tại #49 hoặc log độc lập của Đức Anh ở f5b40d9.

## Kiểm bổ sung trên cùng ứng dụng

Chạy [integration-ui.spec.js](../../tests/e2e/integration-ui.spec.js) từ nhánh bàn giao với preview của 28855fc và DB mới. [TAP gốc](evidence/3-20/28855fc/ui-original.tap) đạt 7/8 ca con, một lỗi làm test cha fail (Node ghi 7 pass, 2 fail, 0 skip).

| Hạng mục | Quan sát |
| --- | --- |
| Trang chủ | Tab tới đăng nhập, Enter mở form. Viền 3,375:1 và focus 8,722:1 trên trắng. |
| Đăng nhập | Viền #8499a4 chỉ 2,969:1 trên trắng, dưới 3:1. Focus 5,169:1 và lỗi 6,574:1 đạt. |
| Board | Chặn GET sau snapshot đầu, thấy cảnh báo và dữ liệu cuối, Thử lại phục hồi sau khi bỏ chặn. |
| Năm route | Không tràn ở 1280, 640, 390, 320 CSS px. [Zoom Chrome](evidence/3-20/28855fc/zoom.txt) với hai profile tạm, cửa sổ 1280×900, zoom mặc định 100% và 200%, DPR 1 và 2. innerWidth bằng scrollWidth tương ứng 1258 và 629 trên cả năm trang. Chỉ kiểm trạng thái ban đầu và đúng vai trò. |

**Bàn giao Hưng 3.5-r2.** Token đã sẵn ở 28855fc. Trong client/src/features/auth/auth.css, thay màu viền thường của .login-form input bằng var(--mq-control-border, #7a8f9a). Đã build thử riêng thay đổi một dòng này và [chạy lại](evidence/3-20/28855fc/ui-login-patch.tap) đạt 9/9, viền 3,375:1. Bản thử chưa ghép vào mã của Hưng. Giữ assertion 3:1 để phát hiện lỗi trước khi ghép.

## Phụ thuộc

[Đo tải #67](https://github.com/laian2006/MediQueue/blob/c847003/docs/testing/load-report.md) có 5.000 GET, p95 91,02 ms, 0 lỗi, tối đa 2.875 ms đến UI. Kết quả sơ bộ, chờ An chốt #49/#33 trước nghiệm thu tải. Kiểm lại sau ghép, kể cả phản hồi Gọi lại muộn, bàn phím toàn luồng và dữ liệu công khai. Chưa xác nhận mọi thiết bị hoặc giờ công. Dùng [kịch bản](../demo/demo-script.md) để diễn tập. Chưa có tag hoặc quyết định phát hành.
