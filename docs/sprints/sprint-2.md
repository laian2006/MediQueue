# Sprint 2 — Tổng kết và bàn giao của leader

## Trạng thái đối chiếu 12/12/2026

Các mục từ 07/12 bên dưới được giữ làm lịch sử. Từ đó, bàn giao 2.19 (#50),
hồ sơ 2.21 (#51), review platform/xác nhận staff 2.18 (#52), xác nhận patient
(#55/#56) và tổng hợp logout 2.6 (#60) đã được An nhận/merge. Không tiếp tục
kết luận các phần này chưa được bàn giao từ bảng theo dõi cũ.

Đức Anh đã gửi [log cài sạch độc lập 2.20](https://github.com/laian2006/MediQueue/issues/33#issuecomment-7625300991)
ngày 11/12, đúng baseline `f5b40d9`: clone và DB mới, npm ci, migrate/seed,
backend 336/336, client 31/31 và build đạt. Log không bao gồm E2E hoặc chạy
dev/preview thủ công. Phần UI liên tục có nguồn riêng tại #49/#52.

2.20 vẫn chưa chốt: Trực tổng hợp log mới vào #49 (đang Draft), Trung review
bản cập nhật, An nghiệm thu. Không yêu cầu Đức Anh làm lại chỉ vì chưa cập
nhật hồ sơ. Baseline cài sạch Sprint 2 khác bản UI mới ở main `7cf6d5a`;
không tính lại các lượt kiểm Sprint 3 thành hoàn thành Sprint 2 đúng hạn.
Hạn gốc và giờ chưa xác nhận giữ nguyên. Chưa đóng toàn bộ Sprint 2.

## Hồ sơ tổng kết ngày 07/12/2026

Lại Quốc Bình An, cập nhật 07/12/2026 trên nền main@df5ccdb.
Sprint 2: tuần 12–13, 16–29/11; giữ nguyên hạn gốc và 20 giờ dự kiến/người
trong [Sprint Plan EN](../planning/MediQueue_Group11_Sprint_Plan.xlsx).
Đây là hồ sơ hoàn thiện muộn, không dời hạn cũ sang Sprint 3.

## Phần An đã bàn giao

- **2.1 — #23, hạn 18/11:** stop/close giữ khóa phiên trong transaction;
  STOPPED chặn cấp mới, còn WAITING/CALLED/REGISTERING không đóng.
  Kiểm tra API/DB phiên ngày 07/12: **35/35 đạt**. [Ca thử/log](../testing/cases/2-1.md).
- **2.2 — #24, hạn 25/11:** SessionPanel tích hợp quầy đầy đủ. Kiểm tra phiên
  **7/7**, phiên với tiếp nhận/ghi vắng/hủy **4/4**, chờ T=60 thật; không sửa
  trạng thái/thời gian bằng SQL trong hai bộ E2E. [Ca thử/log](../testing/cases/2-2.md).
- **2.3 — #25, hạn 27/11:** cập nhật yêu cầu/mô đun/kiến trúc, review và ghép
  đầu ra, đối chiếu phụ thuộc và tổng kết dưới đây. FF 2.1/2.2/2.4/2.5 đã có
  đầu ra kỹ thuật trên main; logout liên tab 2.5 được nghiệm thu qua #37.
  [Hồ sơ 2.3](../testing/cases/2-3.md).

Theo chỉ đạo An đã có, phần leader không mở PR: giữ nhánh WBS, tự kiểm tra/
nghiệm thu và ghi commit/bằng chứng trước khi ghép main. Reviewer gốc là
Trực; chưa có phản hồi thì không ghi Trực đã approve. Quy trình thành viên
khác không thay đổi.

## Review kỹ thuật đã thực hiện

- Phiếu/idempotency/quyền: #19, #20, #26; server/logout #28.
- Queue #21/#22; hủy WAITING #15; quầy #34/#36; sửa diễn giải tranh chấp #35.
- Người bệnh #16 và hồ sơ/review quầy của Đạt #38 merge ngày 03/12.
- Logout liên tab #37 và hồ sơ quầy #39 merge ngày 07/12, xử lý phần Sprint 2
  còn tồn. Auth E2E trên main đạt 8/8; lỗi tab cũ giữ P002 đã được sửa.
- [25/11](../testing/reviews/2026-11-25-concurrency.md),
  [logout 27/11](../testing/reviews/2026-11-27-auth-logout.md),
  [quầy 27/11](../testing/reviews/2026-11-27-staff-controls.md),
  [tích hợp 30/11](../testing/reviews/2026-11-30-sprint2-review.md).

Main nền ngày 07/12 còn chứa đầu ra Sprint 3 #40–42: backend 332/332, quầy
36/36 trên bản ghép; main sau merge qua auth 8/8 và staff-flow 14/14.
Đây là các lượt kiểm tra khi duyệt Sprint 3, chỉ dẫn lại để nhận diện phiên bản;
không tính thành lượt chạy hoặc giờ công mới của 2.3.

## Tổng kết bằng văn bản của leader

Theo quyết định An ngày 07/12, không tổ chức buổi họp riêng để chốt phần việc
này. Review/nghiệm thu dựa trên Issue, commit, test và nội dung dưới đây.
Đây là tổng kết của leader, không phải biên bản đủ bảy người tham dự.

**Kết quả:** đã tích hợp đăng nhập → chọn hồ sơ → lấy/hủy số → gọi/gọi lại →
bắt đầu/hoàn tất/ghi vắng → đóng/mở phiên. Quyền và trạng thái do API/DB quyết
định; phiếu/sự kiện cùng giao dịch. Demo kỹ thuật được chứng minh bằng các
luồng E2E đã chạy, không ghi thành buổi demo trước giảng viên.

**Điều cần giữ:** hợp đồng API/dữ liệu chung; migration có thứ tự; kiểm tra bản
ghép trước merge và main sau merge; phân biệt API, UI, mock và ca chưa chạy.

**Vấn đề:** bàn giao muộn làm phụ thuộc dồn lại; mô tả PR giữ thông tin cũ;
fixture rơi xuống bảng public gây sai lệch API-14; thiếu ghi giờ và bằng chứng
phối hợp. Kết luận dựa trên lịch sử GitHub/test, không gán lời cho thành viên.

**Hành động:** giữ hạn gốc và ghi rõ phần tồn; chủ task bổ sung bằng chứng/giờ
theo thực tế; tách DB app/backend test; review đúng SHA. Trực và Trung hoàn
tất nghiệm thu tích hợp; An tiếp tục 3.1/3.2 rồi chốt 3.3.

## Phần còn lại của cả nhóm

- Trực đã bàn giao nhật ký/bảng ở #32, còn Trung review. #33 thiếu một thành
  viên khác cài sạch và một lượt UI liên tục; test hiện có không thay cài sạch.
- Hồ sơ 2.6/2.9/2.12/2.15/2.18/2.21 tiếp tục theo chủ trì và FF gốc.
- Tổng kết riêng của An không xác nhận mọi người đã review, tham gia sự kiện
  hoặc hoàn thành toàn bộ Sprint 2.

## Giờ công và trạng thái

Kế hoạch An: 2.1 = 6 giờ, 2.2 = 6 giờ, 2.3 = 8 giờ (2 tài liệu, 4 phối hợp/
review, 2 sự kiện), tổng 20 giờ. **Giờ thực tế chưa được An cung cấp.**
Không mặc định 20 giờ, không dùng thời gian công cụ làm giờ lao động, không
tính lại hoạt động Sprint 3 vào Sprint 2.

Mã/kiểm thử/tài liệu của An chốt bằng commit và cập nhật tại
[#23](https://github.com/laian2006/MediQueue/issues/23),
[#24](https://github.com/laian2006/MediQueue/issues/24),
[#25](https://github.com/laian2006/MediQueue/issues/25).
Giờ chưa xác nhận được giữ rõ là dữ liệu chưa có.
