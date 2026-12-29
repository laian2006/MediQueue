# Sprint 3 — Điều phối và điều kiện nghiệm thu của leader

Cập nhật 29/12/2026. Chủ trì Lại Quốc Bình An, WBS 3.3.
Bản ghép tích hợp cuối: `main@9fa8ff8` (đã ghép toàn bộ #49, #64, #76, #77,
#78, #79, #81, #82, #83 trên nền `6b3a94a`); các checkpoint 12/12 (`7cf6d5a`) và
13/12 (`e00f919`) giữ làm lịch sử. Giữ lịch tuần 14–15 (30/11–13/12), demo
tuần 16; không đổi hạn gốc, chủ task hoặc lấy giờ dự kiến làm giờ thực tế.

## Kết luận hiện hành

**Đã chốt bản ghép kỹ thuật cho buổi demo cuối kỳ trên `main@9fa8ff8`** (không
còn PR mở hay lỗi chặn/lộ dữ liệu). Toàn bộ 9 PR hoàn thiện (#49, #64, #76,
#77, #78, #79, #81, #82, #83) đã được duyệt, ghép sạch không xung đột và chạy
kiểm chứng toàn bộ trên cùng một SHA `9fa8ff8`:

- **Backend (`npm test`, `TEST_DATABASE_URL` riêng trên PostgreSQL 18.6):**
  **371/371 đạt** (0 fail, 0 skip).
- **Client (`npm test` và `npm run build`):** **31/31 đạt**, bản production
  build sạch.
- **E2E toàn luồng (13/13 bộ trên DB mới migrate + seed riêng từng bộ, Express
  + Vite preview + Chromium):** **81/81 đạt** (0 fail, 0 skip), bao gồm
  `integration-ui.spec.js` (9/9, xác nhận tương phản viền `--mq-control-border:
  #7a8f9a` ≥ 3:1 trên cả năm màn hình), `staff-flow.spec.js` (15/15, gồm ca hồi
  quy #76), `sprint-2-integration.spec.js` (1/1), `patient-cancel.spec.js`
  (T=60 giây thật) và `session-queue-flow.spec.js` (T=60 giây thật).
- **Tải và độ trễ 3.19 (#77):** số đo sơ bộ trên `28855fc` đạt 5.000/5.000 GET
  (0% lỗi), p95 91,02 ms (≤ 2.000 ms) và độ trễ commit → board tối đa 2.875 ms
  (≤ 5.000 ms) trong điều kiện loopback cục bộ đã ghi rõ tại `load-report.md`.
- **An 3.1/3.2:** kiểm thử và sửa lỗi phiên đã bàn giao; lỗi treo yêu cầu #45 đã
  xử lý. SessionPanel mới của An đã ghép và kiểm trên main. Xem
  `docs/testing/cases/3-1.md`, `3-2.md`, `3-3.md`.
- **Hưng 3.4/3.5/3.6:** ma trận quyền #62, UI login/logout #63, hồ sơ Sprint 3
  #73 và bản cập nhật viền input dùng token chung `3.5-r2` (#83) đã merge.
- **Đức Anh 3.7/3.8/3.9:** #41/#42 và hồ sơ 3.9 #64 (đã sửa thứ tự kiểm tra
  `POST /tickets` tại `d6ab96f`, bổ sung review hồi cứu 3.10/3.11 và được Hưng
  Approve) đã merge.
- **Hoàng Anh 3.10/3.11/3.12:** #69, #70, #71, #72 đã duyệt/merge và kiểm chứng
  trên main.
- **Đạt 3.13/3.14/3.15:** #55, #56, #57, bản sửa viền `/patient` `bug/80` (#81)
  và hồ sơ bàn giao/diễn tập 3.15 (#82) đã được leader review trực tiếp và merge
  để kịp chốt demo.
- **Trung 3.16/3.17/3.18:** #40, #53, #58, #59, #74 và bản sửa lỗi phản hồi gọi
  lại đến muộn sau đăng xuất `bug/75` (#76) đã merge.
- **Trực 2.20/3.19/3.20/3.21:** #61, tổng hợp 2.20 (#49), tài liệu/review phiên
  3.21 (#79), gói tích hợp/token/demo 3.20 (#78) và báo cáo tải 3.19 (#77) đã
  merge.

## Điều kiện chốt 3.3

- [x] Phần phiên 3.1/3.2 và SessionPanel của An có mã, test và bằng chứng.
- [x] Đã review và ghép toàn bộ các bàn giao: #49, #64, #76, #77, #78, #79,
  #81, #82, #83; không còn PR mở.
- [x] Cả năm màn hình có UI mới trên main, đã kiểm trực quan sau khi ghép.
- [x] Đã có log cài sạch độc lập 2.20 của Đức Anh ở baseline `f5b40d9` và tổng
  hợp đầy đủ trong #49 (đóng #33).
- [x] Hoàng Anh bàn giao 3.10/3.11 (#70/#71), Đức Anh hoàn thiện hồ sơ và review
  hồi cứu 3.9 (#64).
- [x] Hoàn thiện token viền control chung `--mq-control-border: #7a8f9a` trên
  cả năm màn hình (#78 + #83 + #81) và kiểm lại bằng `integration-ui.spec.js`
  (9/9 đạt trên `main@9fa8ff8`).
- [x] Trực bàn giao 3.19 (#77) với điều kiện thử và số đo p95/lỗi/độ trễ thực tế.
- [x] Trực tổng hợp 2.20 trên #49, Trung review, An nghiệm thu và merge.
- [x] Trực bàn giao 3.20 (#78): token chung, kịch bản demo, checklist, báo cáo
  tích hợp và ca kiểm UI; An chạy kiểm chứng lại trên `main@9fa8ff8` đạt
  371/371 backend, 31/31 client, build và 81/81 E2E (13/13 bộ).
- [x] An đối chiếu FF 3.2/3.5/3.8/3.11/3.14/3.17/3.20 và duyệt phiên bản demo
  cuối trên `main@9fa8ff8`.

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
