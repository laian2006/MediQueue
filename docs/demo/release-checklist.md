# Kiểm tra trước khi bàn giao · 3.20

Mốc diễn tập 28855fc ngày 26/12/2026. [Báo cáo](../testing/final-report.md) · [Kịch bản](demo-script.md) · [Issue #68](https://github.com/laian2006/MediQueue/issues/68).

- [x] Tách bằng chứng 2.20 ở f5b40d9 khỏi lượt thử trên giao diện mới.
- [x] Sửa token chung ở [28855fc](https://github.com/laian2006/MediQueue/commit/28855fcfcbffb905c0ca6cbaa028a83933930d09).
- [x] [Trung đã duyệt #49](https://github.com/laian2006/MediQueue/pull/49#pullrequestreview-6514743112).
- [ ] An nghiệm thu #33 và ghép #49. Chốt tải #67 sau phụ thuộc này.
- [ ] Hưng nối input login vào token chung trên task/3.5-r2. Đo lại viền thường, lỗi, focus.
- [ ] Đối chiếu #75/#76 với Trung và chạy ca phản hồi muộn sau logout trên bản ghép.
- [ ] An xác nhận 3.2, 3.5, 3.8, 3.11, 3.14, 3.17 và 3.19. Ghi SHA main cuối.
- [ ] Clone đúng SHA đó, chạy lại cài sạch, migrate/seed, backend, client, build và E2E. Mỗi bộ E2E dùng DB mới. Ghi cả fail/skip.
- [ ] Kiểm năm màn hình, quyền, dữ liệu board, mất mạng, bàn phím, focus, tương phản và zoom trình duyệt 200%. Ghi lỗi chặn và chủ xử lý.
- [ ] Diễn tập từ cùng mã, README và seed. Kiểm gói không có .env, token, node_modules hoặc dist.
- [ ] Trung review, An nghiệm thu 3.3 và quyết định phiên bản. Chỉ sau đó mới gắn tag hoặc phát hành.
