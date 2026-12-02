# Bằng chứng task 2.5 (giao diện đăng xuất)

Thử thủ công ngày 02/12/2026 trên Chrome, Windows, nhánh `task/2.5-r2`, DB phát triển riêng đã
seed. Kết quả từng ca ghi ở `docs/testing/cases/2-5.md`.

| Ảnh | Ca | Nội dung |
| --- | --- | --- |
| `ui-01-login-khong-co-nut-dang-xuat.png` | UI-01 | `/login` không có nút Đăng xuất |
| `ui-01-board-khong-co-nut-dang-xuat.png` | UI-01 | `/board` không có nút Đăng xuất |
| `ui-01-patient-co-nut-dang-xuat.png` | UI-01 | `/patient` có nút Đăng xuất (rep_a) |
| `ui-02-truoc-dang-xuat-co-cookie.png` | UI-02 | Cookie `mediqueue.sid` có trước khi đăng xuất |
| `ui-02-sau-dang-xuat-ve-login-cookie-mat.png` | UI-02 | Sau đăng xuất: về `/login`, bảng cookie trống |
| `ui-02-curl-cookie-cu-401.png` | UI-02 | `curl` phát lại cookie cũ gọi `/auth/me`: 401 `UNAUTHENTICATED` |
| `ui-03-rep_a-ho-so-P001-P002.png` | UI-03 | rep_a chọn hồ sơ: P001, P002 |
| `ui-03-rep_b-ho-so-P001-P003.png` | UI-03 | rep_b cùng trình duyệt: P001, P003, không có P002 |
| `ui-04-tab-cu-bao-can-dang-nhap.png` | UI-04 | Tab cũ sau khi đăng xuất ở tab khác: báo cần đăng nhập |
| `ui-05-offline-chua-dang-xuat.png` | UI-05 | Offline: "Chưa đăng xuất…", ở lại `/patient` |
| `ui-05-online-bam-lai-ve-login.png` | UI-05 | Bật mạng, bấm lại: về `/login` |

Ảnh `ui-02-truoc-dang-xuat-co-cookie.png` có giá trị cookie phiên; phiên đó đã bị hủy khi đăng xuất
nên không còn dùng được.
