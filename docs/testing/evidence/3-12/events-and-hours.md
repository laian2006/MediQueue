# 3.12 — Sự kiện và giờ thực tế

Chủ phần: Hồ Sỹ Hoàng Anh. Cập nhật 13/12/2026.

Theo xác nhận của tác giả trong phiên làm việc này: chưa có thông tin sự kiện để ghi; để trống các trường thực tế và cập nhật sau. Không dùng thời gian công cụ hoặc giờ dự kiến làm giờ lao động của tác giả.

## Phân bổ kế hoạch

| Phần việc | Giờ kế hoạch | Giờ thực tế | Trạng thái số liệu |
| --- | ---: | --- | --- |
| Tài liệu | 2 | | Chưa cung cấp |
| Phối hợp/review | 4 | | Chưa cung cấp |
| Sự kiện sprint | 2 | | Chưa cung cấp |

Tổng 8 giờ là kế hoạch WBS, không phải số giờ đã thực hiện hoặc đã nghiệm thu.

## Bằng chứng sự kiện

Trạng thái: **Chưa cung cấp — không ghi đã hoàn thành.**

| Hoạt động | Ngày/giờ | Người tham gia | Link Issue/biên bản | Kết quả/xác nhận |
| --- | --- | --- | --- | --- |
| Demo | | | | |
| Tổng kết/retro bằng văn bản | | | | |
| Trao đổi phối hợp/review với nhóm | | | | |

An đã chọn cách tổng kết bằng văn bản trong docs/sprints/sprint-3.md. Nội dung chuẩn bị dưới đây không phải bằng chứng một buổi họp đã diễn ra, không phải ý kiến đã được nhóm xác nhận.

## Nội dung chuẩn bị để thảo luận sau

- Điểm đã kiểm chứng: giữ thứ tự khóa và transaction chung; test đồng thời kiểm Ticket lẫn TicketEvent; các ca người bệnh cần được kiểm lại sau ghép UI chung.
- Điểm cần cải thiện: ghi rõ branch/SHA và chờ phụ thuộc đúng lúc; tách kết quả trên nhánh khỏi main; cập nhật số liệu sau mỗi lần bàn giao.
- Việc đề xuất tiếp theo: Đức Anh review #70/#71; An ghép và đối chiếu main; Trung xác nhận điểm ghép quầy; Trực nhận các ca quan trọng và hồ sơ cho bản cuối.
- Giới hạn cần giữ trong demo: không gán kết quả test thành kết quả tải, mọi trình duyệt hoặc thiết bị thật; giữ các mục theo dõi UI chung của #47.

## Cách cập nhật sau khi có dữ liệu thật

1. Điền ngày/giờ, người thực sự tham gia, link Issue/biên bản và kết quả thực tế vào bảng.
2. Ghi giờ thực tế của tác giả cho từng phần, có nguồn đối chiếu; không cộng lại ca kiểm đã ghi ở task khác thành giờ mới.
3. Cập nhật mục sự kiện/giờ trong docs/testing/cases/3-12.md; chỉ đánh dấu phần đã có bằng chứng và được nhóm chấp nhận.
4. Nếu nhánh 3.12 chưa merge, commit các file liên quan bằng: docs(queue): record actual sprint 3 events and hours (3.12), rồi push lên cùng nhánh.
5. Nếu 3.12 đã merge, ghi bằng chứng trên Issue và dùng nhánh bổ sung do An giao theo quy trình; không push tiếp nhánh cũ.
