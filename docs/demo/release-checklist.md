# Kiểm tra trước khi bàn giao · 3.20

Cập nhật chốt bản ghép `main@9fa8ff8` ngày 29/12/2026 (mốc diễn tập trước đó `28855fc` ngày 26/12/2026). [Báo cáo](../testing/final-report.md) · [Kịch bản](demo-script.md) · [Sprint 3](../sprints/sprint-3.md) · [Issue #68](https://github.com/laian2006/MediQueue/issues/68).

- [x] Tách bằng chứng 2.20 ở `f5b40d9` khỏi lượt thử trên giao diện mới.
- [x] Sửa token chung `--mq-control-border: #7a8f9a` ở [28855fc](https://github.com/laian2006/MediQueue/commit/28855fcfcbffb905c0ca6cbaa028a83933930d09) (#78).
- [x] [Trung đã duyệt #49](https://github.com/laian2006/MediQueue/pull/49#pullrequestreview-6514743112).
- [x] An nghiệm thu #33 và ghép #49; chốt và ghép báo cáo tải #67/#77 (số đo sơ bộ trên `28855fc`: 5.000/5.000 GET, 0 lỗi, p95 91,02 ms, commit → board tối đa 2.875 ms).
- [x] Hưng nối input login vào token chung trên `task/3.5-r2` (#83) và Đạt nối `/patient` trên `bug/80` (#81); đo lại viền đạt ≥ 3,37:1 trên trắng.
- [x] Đối chiếu và ghép #75/#76; ca phản hồi `Gọi lại` muộn sau đăng xuất đạt trên `main@9fa8ff8` (`staff-flow.spec.js` 15/15).
- [x] An xác nhận 3.2, 3.5, 3.8, 3.11, 3.14, 3.17, 3.19, 3.20, 3.21. Ghi SHA bản ghép tích hợp cuối: `9fa8ff8`.
- [x] Trên `main@9fa8ff8` (Windows, Node 26.13.1, PostgreSQL 18.6, Chromium): chạy lại backend **371/371**, client **31/31**, `vite build` đạt và toàn bộ **13/13 bộ E2E = 81/81 đạt** (0 fail, 0 skip), mỗi bộ dùng DB mới migrate + seed riêng.
- [x] Kiểm năm màn hình, quyền, dữ liệu board ẩn danh, mất mạng/phục hồi, bàn phím, focus, tương phản (`integration-ui.spec.js` 9/9) và zoom 200%. Không còn lỗi chặn.
- [x] Kiểm gói sạch: không commit `.env`, token, `node_modules` hay `dist`; sẵn sàng diễn tập theo [kịch bản demo](demo-script.md).
- [x] An nghiệm thu 3.3 và chốt bản demo cuối kỳ trên `main@9fa8ff8`.
