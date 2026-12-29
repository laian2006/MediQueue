# Kiểm tra viền trên /patient ngày 27/12/2026

[Issue #80](https://github.com/laian2006/MediQueue/issues/80) phát hiện khi kiểm tra 3.15.
Màu đặt trực tiếp tại ô chọn hồ sơ và nút phụ khiến hai viền giữ màu cũ dù nền chung đã đổi.
Bản sửa [a408476](https://github.com/laian2006/MediQueue/commit/a40847651047ebaed2a8498a887c6f109b6542d1)
dùng `var(--mq-control-border, #7a8f9a)` ở cả hai chỗ. Giá trị dự phòng chỉ có tác dụng khi thiếu biến.

| Bản thử | Viền thực tế | Trên trắng | Trên nền lỗi #fef3f2 | So với 3:1 |
| --- | --- | ---: | ---: | --- |
| [main 6b3a94a](base-contrast.txt) | #8499a4 | 2,9688 | 2,7308 | Chưa đạt |
| [#78 tại 03417bb](token-only-contrast.txt) | #8499a4 | 2,9688 | 2,7308 | Chưa đạt |
| [a408476 trên main](bug80-contrast.txt) | #8499a4 | 2,9688 | 2,7308 | Chờ màu chung |
| [#78 ghép cục bộ với a408476](combined-contrast.txt) | #7a8f9a | 3,3745 | 3,1040 | Đạt |

**Thứ tự ghép đề xuất** là nhận màu chung ở [#78](https://github.com/laian2006/MediQueue/pull/78),
ghép phần patient, sau đó đo lại trên main cuối. Bản thử cục bộ lấy nguyên `03417bb` và chỉ thay
`client/src/features/patient/patient.css` bằng tệp tại `a408476`. Không đổi token gốc.

## Cách kiểm lại

1. Dùng Chrome 159.0.8154.113, cửa sổ 390 px, bản build Vite, API thật và DB thử PostgreSQL 18.6 mới có migration 001–004 và seed 001. Đăng nhập `rep_a`.
2. Chặn một lần GET `/api/v1/patients` khi mở `/patient`. Trên nút **Thử tải lại**, so sánh `borderTopColor` với nền trắng của nút và nền hồng của khung lỗi. [Trước](base-retry.png) và [sau khi ghép](combined-retry.png).
3. Bấm thử lại. Đo viền ô chọn trên nền trắng trước khi focus. Dùng Tab và Shift+Tab kiểm viền focus 3 px, chọn P002 và kiểm mã ở dòng xác nhận. [Trước](base-profile.png) và [sau khi ghép](combined-profile.png).
4. Dùng các màu RGB đã lưu trong log, tuyến tính hóa từng kênh sRGB rồi tính độ chói theo trọng số 0,2126 / 0,7152 / 0,0722. Tỷ lệ là (độ chói sáng hơn + 0,05) chia (độ chói tối hơn + 0,05). Hai trạng thái trên đều vừa khung ngang. Kết luận giới hạn ở hai viền.

## Hồi quy

Mỗi cột chạy riêng bằng Node 24.22.2 và Playwright 1.65.0 với Chrome.
Mỗi bộ E2E dùng một DB thử mới. T mặc định 60 giây. [Cách chạy E2E](../../../../../tests/README.md).

| Kiểm tra | a408476 | #78 ghép a408476 |
| --- | --- | --- |
| Client và build | [31/31](bug80-client.tap), [đạt](bug80-build.txt) | [31/31](combined-client.tap), [đạt](combined-build.txt) |
| Lấy số và thử lại | [5/5](bug80-patient-flow.tap) | [5/5](combined-patient-flow.tap) |
| Cô lập tài khoản | [3/3](bug80-patient-isolation.tap) | [3/3](combined-patient-isolation.tap) |
| Đăng xuất | [8/8](bug80-auth-logout.tap) | [8/8](combined-auth-logout.tap) |
| Hủy, mất mạng, xung đột | [1/1](bug80-patient-cancel.tap) | [1/1](combined-patient-cancel.tap) |

Lượt khởi động patient-cancel đầu ở hai thư mục thiếu gói `pg` cho bước đọc nhật ký.
Đã chạy `npm ci` tại server rồi chạy lại từ đầu với DB mới. Các log liên kết là lượt hoàn chỉnh.
Không thay đổi API, schema hoặc luồng hủy. Kiểm thử tự động có trợ lý AI hỗ trợ.
