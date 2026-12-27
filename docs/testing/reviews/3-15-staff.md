# 3.15 — Đối chiếu màn hình quầy với luồng người bệnh

Ngày 27/12/2026, Đặng Thành Đạt (TV4) review phần của Trần Quang Trung.
Trợ lý AI hỗ trợ đọc thay đổi và chạy kiểm thử độc lập. Theo
[yêu cầu tại #68](https://github.com/laian2006/MediQueue/issues/68#issuecomment-7953545171),
năm nhận xét dưới đây đều được ghi **sau merge**. Các lần duyệt trước merge thuộc An.

| PR và nhận xét | Đầu nhánh → bản ghép | Kết luận |
| --- | --- | --- |
| [#40, kiểm thử quầy](https://github.com/laian2006/MediQueue/pull/40#issuecomment-8112545130) | `8388e6e` → `d835b53` | Gọi lại qua API thật rồi ngắt phản hồi. Có kiểm cùng phiếu và thời điểm gọi mới, khóa thao tác khi mất mạng và phục hồi. Trên main, ba bộ quầy đạt 36/36 với T=8 cho conflict. [Lượt T=60](../evidence/3-16/chrome-staff-conflict-T60.tap) là của Trung. |
| [#53, giao diện](https://github.com/laian2006/MediQueue/pull/53#issuecomment-8112547728) | `27b9f14` → `a819032` | Đã xem ảnh [390 px](../evidence/3-17/ui/after-390.png) và [1440 px](../evidence/3-17/ui/after-1440.png), mã hiển thị, SessionPanel và hướng dẫn quầy. 001 đang gọi, 002 còn chờ. Mã và tên hồ sơ không xuất hiện trong danh sách chờ. Bố cục và thao tác khớp luồng. |
| [#58, kiểm tra bảng](https://github.com/laian2006/MediQueue/pull/58#issuecomment-8112549597) | `c41bc79` → `2269a2e` | Chờ đúng 001 biến mất thay cho 1, tránh vượt qua bước chờ khi 001 còn hiện. Vẫn kiểm cả hai hàng chờ chỉ còn số 2 và dữ liệu công khai không có danh tính. [Đạt 1/1](../evidence/3-15/main/public-board-flow.tap). |
| [#59, cập nhật mốc ghép](https://github.com/laian2006/MediQueue/pull/59#issuecomment-8112551780) | `59f017d` → `724d38e` | Đối chiếu #52, #53, #54 và #57 với lịch sử main. Hồ sơ ghi đúng trạng thái ngày 09/12 và tách người thực hiện. Các mục đang chờ nền chung tại thời điểm đó đã được cập nhật ở #74. |
| [#74, tích hợp](https://github.com/laian2006/MediQueue/pull/74#issuecomment-8112554707) | `d25361f` → `6b3a94a` | Đối chiếu [sáu log của Trung](../evidence/3-18/review-2026-12-14/) được 54/54. Mã client, server, database và tests ở `fa98daf` trùng với `6b3a94a`. Review này chấp nhận phạm vi tài liệu và bằng chứng đã nộp. Trực và Trung tiếp tục đối chiếu gói cuối #77, #78. |

## Lỗi phát sinh sau khi rời quầy

[Review #76 tại 7e27b01](https://github.com/laian2006/MediQueue/pull/76#pullrequestreview-6519352099)
xử lý [#75](https://github.com/laian2006/MediQueue/issues/75). Chỉ hai tệp khác main là
`StaffPage.jsx` và `staff-flow.spec.js`. Giữ nguyên ca mới của PR, thay phiên bản ứng dụng
để so sánh. Sau khi máy chủ xử lý **Gọi lại**, giữ phản hồi HTTP 200 đến khi đăng xuất,
về `/login` và màn quầy đã bị gỡ. Trả phản hồi, theo dõi yêu cầu mới trong một giây.

- [Trước sửa trên 6b3a94a](../evidence/3-15/pr76/baseline.tap) có một GET `/api/v1/sessions/current` thừa.
  TAP ghi hai mục trượt do tính cả ca con và ca cha. Đây là một lỗi tái hiện có chủ đích.
- [Chrome](../evidence/3-15/pr76/chrome/staff-flow.tap) và [Edge](../evidence/3-15/pr76/edge/staff-flow.tap)
  trên `7e27b01` cùng đạt 15/15. Không còn GET thừa hoặc số cũ hiển thị trong ca này.
- Khi rời trang hoặc thay API, `viewVersion` làm mất hiệu lực thao tác cũ. Các nhánh thành công,
  lỗi và `finally` kiểm phiên bản trước khi cập nhật, mở khóa hoặc đọc lại. Khi quầy đang mở,
  phản hồi vẫn dẫn đến lần đọc mới. Phần đổi đối tượng API được đối chiếu bằng đọc mã.

[Log Chrome](../evidence/3-15/pr76/chrome/) và [log Edge](../evidence/3-15/pr76/edge/)
mỗi bên đạt 46/46 với staff-flow 15, lifecycle 11, conflict 11, auth-logout 8 và board 1.
[Client 31/31](../evidence/3-15/pr76/client.tap) và [build](../evidence/3-15/pr76/build.txt) đạt.
Kết quả này thuộc nhánh sửa, tách khỏi 70 ca có sẵn trên main.

## Đối chiếu thêm các lượt trước

- [#6](https://github.com/laian2006/MediQueue/pull/6) tại `d8abd90` dùng dữ liệu mô phỏng,
  chặn gọi lặp bằng `submittingRef` và có vị trí ghép SessionPanel. Danh sách chờ hiển thị
  số và thời gian. Giới hạn của bản này là chưa có API quầy thật.
- [#18](https://github.com/laian2006/MediQueue/pull/18) tại `5d5940e` nối API quầy,
  gọi lại khi đổi phiên và hủy lượt đọc còn treo khi yêu cầu đi cùng bị lỗi.
  [staff-flow trên main](../evidence/3-15/main/staff-flow.tap) kiểm lại tích hợp hiện tại,
  gồm 409 khi cửa sổ cũ gọi và 403 khi đại diện vào quầy. Hai bản lịch sử được đọc mã,
  không chạy lại trên nền cũ.
- [Review Sprint 2 đã có](2-15-staff.md) bao gồm #34 và #36. Lượt này không tính lại
  thời gian review cũ. [Hồ sơ 3.15](../cases/3-15.md) ghi các điều kiện còn lại.
