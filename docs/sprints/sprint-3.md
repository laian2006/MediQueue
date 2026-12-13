# Sprint 3 — Điều phối và điều kiện nghiệm thu của leader

Cập nhật 13/12/2026. Chủ trì Lại Quốc Bình An, WBS 3.3, nhánh `task/3.3-r4`.
Nền bản ghép mới `main@e00f919`; checkpoint 12/12 tại `7cf6d5a` giữ làm lịch sử.
Giữ lịch tuần 14–15 (30/11–13/12), demo tuần 16;
không đổi hạn, chủ task hoặc lấy giờ dự kiến làm giờ thực tế.

## Kết luận hiện hành

Chưa chốt Sprint 3 hoặc bản phát hành cuối. Phần chức năng/UI đã có trên main
được nghiệm thu theo phạm vi từng PR; còn các đầu vào bắt buộc cho 3.3/3.20.
Không tạo tag/release để thay thế bằng chứng còn thiếu.

- **An 3.1/3.2:** kiểm thử và sửa lỗi phiên đã bàn giao; lỗi treo yêu cầu #45 đã
  xử lý. SessionPanel mới của An đã ghép và kiểm trên main. Phần còn lại của
  An là điều phối, kiểm chứng bản ghép và nghiệm thu cuối, không làm lại code
  của task đã được nhận. Xem `docs/testing/cases/3-1.md`, `3-2.md`, `3-3.md`.
- **Hưng 3.4/3.5:** ma trận quyền #62 và UI login/logout #63 đã merge. Góp ý viền
  input còn phối hợp Trực; chưa suy ra toàn bộ hồ sơ 3.6 đã xong từ hai PR này.
- **Đức Anh 3.7/3.8:** #41/#42 đã nghiệm thu. Hồ sơ 3.9 ở #64 được An yêu cầu
  sửa mô tả thứ tự validation/auth; không sửa runtime để khớp câu cũ. Review
  3.10/3.11 nay đã có đầu vào #70/#71 được An nhận; Đức Anh review theo phân
  công và ghi kết quả thực vào 3.9, không ghi chưa có PR hoặc nhận review An
  thành lượt review của mình. Sửa #64 trên cùng nhánh đang mở.
- **Hoàng Anh 3.10/3.11:** An đã duyệt/merge #70 và #71 ngày 13/12. Bộ mới
  kiểm 16 race HTTP/DB và ngoại lệ, không đổi runtime, không nhận một lỗi
  chưa tái hiện là đã sửa. Kỹ thuật được đối chiếu trên main; #65/#66 có thể
  chốt phạm vi kỹ thuật. Hồ sơ hồi cứu 2.12 #69 và tài liệu/peer review 3.12
  #72 cũng đã nhận, không chốt giờ/sự kiện hoặc toàn 2.12/3.12 từ đó.
- **Đạt 3.13/3.14:** kiểm thử patient #55, hồ sơ #56 và UI #57 đã nhận. Phần
  review/hồ sơ 3.15 cần nguồn thực, không tính lại test đã dẫn thành giờ mới.
- **Trung 3.16/3.17:** đã nhận #40/#53, sửa selector test #58; hồ sơ 3.18 #59
  đã cập nhật. Còn review phần tích hợp cuối 3.20 khi Trực bàn giao.
- **Trực 3.19/3.20:** nền UI chung/home/board #61 đã nhận trong phạm vi UI.
  Chưa có báo cáo tải 3.19 và gói nghiệm thu cuối 3.20. Chủ nhiệm và thứ tự
  phụ thuộc không thay đổi.

## Điều kiện chốt 3.3

- [x] Phần phiên 3.1/3.2 và SessionPanel của An có mã, test và bằng chứng.
- [x] Đã review các bàn giao hiện có; #64 được phản hồi chỗ cần sửa, Draft #49 giữ lại.
- [x] Cả năm màn hình có UI mới trên main, với review riêng cho từng phần.
- [x] Đã có log cài sạch độc lập 2.20 của Đức Anh ở baseline `f5b40d9`.
- [x] Hoàng Anh bàn giao 3.10/3.11, An review và kiểm chứng phần kỹ thuật trên
  main sau merge. Không ghi thay Đức Anh đã review; hồ sơ 3.9 còn phản hồi #64.
- [ ] Hoàn thiện góp ý viền control chung với Hưng/Trực và kiểm lại bản ghép.
- [ ] Trực bàn giao 3.19 với điều kiện thử, số đo p95/lỗi/độ trễ thực tế.
- [ ] Trực tổng hợp 2.20 trên #49, Trung review bản cập nhật, An nghiệm thu.
- [ ] Trực bàn giao 3.20: cùng SHA cho mã, seed, README, kết quả hồi quy/cài
  sạch bản cuối, kịch bản demo, checklist và các lỗi/giới hạn còn lại.
- [ ] An đối chiếu FF 3.2/3.5/3.8/3.11/3.14/3.17/3.20 và duyệt phiên bản cuối.

Checklist đã đánh dấu chỉ xác nhận phần được mô tả; không nhận mọi khả năng
truy cập, trình duyệt hoặc hiệu năng là đã đạt. Kết quả kiểm tra của An và
nguồn cài sạch được phân biệt trong
[báo cáo đối chiếu 12/12](../testing/reviews/2026-12-12-leader-readiness.md).
Đợt 13/12 đạt backend 371/371, client 31/31, build và 54/54 E2E chọn lọc;
nguồn và giới hạn tại [review #69–#72](../testing/reviews/2026-12-13-pr69-72-review.md).

## Phần tồn Sprint 2

Đức Anh đã gửi [log cài sạch độc lập ngày 11/12](https://github.com/laian2006/MediQueue/issues/33#issuecomment-7625300991):
clone mới đúng SHA `f5b40d9`, DB app/test mới, npm ci, migrate/seed, backend
336/336, client 31/31 và build đạt. Không chạy E2E hoặc dev/preview bằng tay
trong lượt đó. Đây là log do Đức Anh báo cáo, được An đối chiếu, không phải
lượt chạy mới của An hoặc cài sạch bản main mới có tất cả UI.

#49 vẫn Draft: Trực tổng hợp log vào hồ sơ 2.20 và cập nhật chính PR này;
Trung review phần mới rồi An nghiệm thu. Không tiếp tục nhắc Đức Anh rằng
chưa có lượt cài sạch; chỉ yêu cầu bổ sung nếu phát hiện thiếu sót cụ thể.
Giữ hạn gốc và tách phần tồn khỏi kết quả đúng hạn.

## Quyết định phối hợp UI

Theo góp ý #63 và phản hồi Hưng trên #47, An chọn **#7a8f9a** cho
`--mq-control-border` (đo khoảng 3,37:1 trên trắng và 3,13:1 trên #f4f7f8).
Đây là quyết định cho lượt sửa tiếp; runtime tại baseline `7cf6d5a` vẫn dùng
#8499a4, không ghi đã sửa hoặc đã đạt non-text contrast.

- Trực cập nhật token chung và đối chiếu các control dùng token trong
  `task/3.20-r2`; báo lại SHA. Không đổi màu viền panel trang trí một cách
  đại trà và không suy từ màu viền sang toàn bộ khả năng truy cập.
- Hưng dùng `var(--mq-control-border, #7a8f9a)` cho input login trong
  `task/3.5-r2`, phối hợp nền mới của Trực, đo lại trạng thái thường/lỗi/focus,
  cập nhật ảnh và kết quả. Không sửa token root thay Trực.
- Giữ quyền/DTO/FIFO/T/requestId/polling và phạm vi cũ; không thêm thư viện.
  Đợt UI là bổ sung đã giao công khai tại #47, không lấp vào giờ gốc chưa có số.

## Tổng kết bằng văn bản của An

Giữ cách tổng kết bằng văn bản theo quyết định trước. Không dựng buổi họp,
danh sách tham dự hoặc ý kiến của thành viên. Kết quả tốt là giữ hợp đồng
chung và kiểm lại mã đã ghép. Điểm cần cải thiện là phản hồi phụ thuộc sớm,
cập nhật checklist sau merge và chốt một SHA cho bản bàn giao cuối.

Giờ thực tế của An chưa được cung cấp; 8 giờ ở 3.3 là dự kiến (2/4/2). Không
lấy thời gian công cụ hoặc giờ của thành viên làm giờ lao động của An.
