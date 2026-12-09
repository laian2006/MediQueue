# Thiết kế UI vận hành quầy (1.16, 1.17, 2.16, 2.17)

Chủ trì: Trần Quang Trung. Reviewer: Đặng Thành Đạt.

UI 3.17 trên nhánh `task/3.17` được cập nhật ngày 09/12 theo #47 và thiết kế
chung hiện hành: một header của App, toolbar phiên, current/waiting 54%/46%,
mobile một cột, số ba chữ số và primary theo trạng thái. Dùng primitive/var
mq-* với fallback scoped; chưa có tokens/header mới của Trực trên main tại
lần kiểm tra. Xem `docs/testing/cases/3-17.md`, ảnh thật ở evidence/3-17 và
`docs/demo/staff-guide.md`. Các mục dưới giữ lịch sử thiết kế/ghép từ Sprint 1–2.

**UI hiện hành từ 09/12/2026:** thực hiện theo [thiết kế chung](../../architecture/shared-design-v1.0.md#thiết-kế-ui-thống-nhất) và [mẫu UI](../ui-reference.html#staff) kèm CSS cùng thư mục. Hai tệp wireframe tại đây đã ghi đè theo chuẩn mới. Mô tả dưới đây là hợp đồng tích hợp/trạng thái, không phải chuẩn màu/layout cũ. Một header chung của App; không giữ thêm staff-header. SessionPanel vẫn do An phụ trách. Chuẩn mới chưa đồng nghĩa UI runtime đã được triển khai.

Trạng thái: 1.16 (UI, mock), 1.17 (nối API 1.11, SessionPanel 1.2, PostgreSQL
thật, PR #18) và 2.16 (gọi lại, bắt đầu, hoàn tất theo API 2.10, PR #34) đã
merge. Task 2.17 thêm ghi vắng theo API 2.11, hiển thị thời gian T và xử lý xung
đột hai cửa sổ; đã merge qua #36 tại `13e6f70`, An nghiệm thu kỹ thuật theo #31.
Đạt kiểm tra sau merge ngày 03/12 trong `docs/testing/reviews/2-15-staff.md`.
Giờ thực tế/sự kiện và FF của 2.18 vẫn chưa đủ để đóng hồ sơ toàn bộ.
Xem `docs/modules/staff.md` và `docs/testing/cases/2-18.md` (cập nhật 05/12/2026).

## Luồng và wireframe

Đăng nhập STAFF (Hưng, ngoài phạm vi 1.16) → đọc phiên hiện tại → đọc lượt hiện
tại và hàng chờ → gọi số tiếp theo khi quầy rảnh → đọc lại từ máy chủ.

- `wireframe-desktop.svg`: khu vực phiên ở trên, hai cột lượt hiện tại và hàng chờ.
- `wireframe-mobile.svg`: cùng nội dung theo một cột, viewport 360 px.
- Panel lượt hiện tại có điểm nhấn teal và số lớn; hàng chờ là danh sách số nhỏ hơn. Dùng đúng tokens và responsive theo thiết kế chung.
- CALLED và REGISTERING có nhãn chữ riêng, quầy bận/rảnh cũng ghi bằng chữ.

## Quy định hiển thị

| Tình huống | Lượt hiện tại | Hàng chờ | Nút gọi số tiếp theo |
| --- | --- | --- | --- |
| Quầy rảnh, có WAITING | Chưa có lượt, Quầy rảnh | Danh sách số | Bấm được |
| Có CALLED | Số, Đang gọi, Quầy bận | Danh sách số | Khóa, ghi lý do quầy bận |
| Có REGISTERING | Số, Đang tiếp nhận, Quầy bận | Danh sách số | Khóa, ghi lý do quầy bận |
| Hàng rỗng | Chưa có lượt, Quầy rảnh | Hàng chờ đang trống | Khóa, ghi lý do hàng rỗng |
| Chưa có phiên | Chưa có lượt | Chưa có hàng chờ, không đọc API quầy | Khóa, ghi lý do chưa có phiên |
| Phiên STOPPED | Như OPEN | Như OPEN | Như OPEN, vẫn xử lý phiếu cũ |
| Đang tải lần đầu | Thông báo đang tải toàn trang, chưa hiện panel | | Chưa hiện |
| Tải lần đầu lỗi | Báo lỗi và Thử tải lại, không có số | | Chưa hiện |
| Tải lại lỗi | Giữ dữ liệu cũ, cảnh báo kèm thời điểm | Giữ dữ liệu cũ | Khóa đến khi tải lại được |
| Đang gửi | Giữ nguyên, không tự đổi số | Giữ nguyên | Khóa, ghi Đang gọi… |
| Có CALLED (2.16, 2.17) | Nút Bắt đầu tiếp nhận (chính), Gọi lại, Ghi vắng; dòng Ghi vắng đếm ngược T | Danh sách số | Khóa, ghi lý do quầy bận |
| CALLED chưa đủ T (2.17) | Ghi vắng khóa, hiện "Còn N giây (T = … giây)" | Danh sách số | Khóa |
| CALLED đã đủ T (2.17) | Ghi vắng mở, hiện "Đã đủ … giây, có thể ghi vắng" | Danh sách số | Khóa |
| Có REGISTERING (2.16) | Nút Hoàn tất đăng ký | Danh sách số | Khóa, ghi lý do quầy bận |
| Dữ liệu cũ có lượt (2.16) | Khóa các nút thao tác, nhắc tải lại | Giữ dữ liệu cũ | Khóa |
| 401 `UNAUTHENTICATED` | Báo cần đăng nhập tài khoản nhân viên, bỏ dữ liệu đang hiện | | Chưa hiện |
| 403 `FORBIDDEN` | Báo tài khoản không có quyền vận hành quầy, bỏ dữ liệu đang hiện | | Chưa hiện |

Kết quả thao tác hiển thị phía trên hai panel:

- Thành công: chỉ sau phản hồi API, số lấy từ Ticket trả về.
- `COUNTER_BUSY`, `QUEUE_EMPTY`, `INVALID_STATE`: nêu lý do từ chối, giữ thông báo
  sau khi tải lại.
- Gọi lại, bắt đầu, hoàn tất (2.16): `INVALID_STATE` báo trạng thái phiếu đã đổi
  (thường do cửa sổ khác), `NOT_FOUND` báo không tìm thấy phiếu; đều tải lại.
- Ghi vắng (2.17): `NO_SHOW_TOO_EARLY` báo chưa đủ thời gian chờ kể từ lần gọi
  gần nhất, kèm số giây còn lại từ `details.remainingSeconds`, gợi ý cửa sổ khác
  vừa gọi lại; tải lại để đếm ngược theo lần gọi mới.
- Máy chủ trả 4xx với mã chưa có thông báo riêng: báo máy chủ từ chối kèm mã.
- Không có phản hồi hoặc 5xx: báo chưa có xác nhận, không khẳng định đã làm hay chưa.
- Mọi thao tác dùng chung một cờ đang gửi: bấm lặp chỉ gửi một yêu cầu; xong thì
  đọc lại lượt hiện tại và hàng chờ từ máy chủ.

Màn hình chỉ hiển thị số và thời gian. DTO Ticket v1.0 không có tên hoặc mã hồ
sơ, và UUID nội bộ không được hiện ra màn hình.

## Tệp và cách ghép

- `client/src/features/staff/StaffPage.jsx`: màn hình quầy, export mặc định; mặc
  định dùng `staff.api.js`.
- `staff.api.js`: nối API thật qua `http.js` (bốn phương thức từ 1.17, ba thao
  tác theo phiếu từ 2.16).
- `components/CurrentTicket.jsx`: lượt hiện tại, không suy ra quy tắc hàng chờ.
- `components/WaitingList.jsx`: hàng chờ theo đúng thứ tự máy chủ trả về.
- `mocks/staff.mock.js`: fixture và adapter Promise trả envelope `{data}`.
- `staff.css`: CSS chỉ trong phạm vi class `staff-`.

Route `/staff` của khung 1.19 truyền SessionPanel của An (1.2):

```jsx
<StaffPage sessionPanel={<SessionPanel />} />
```

StaffPage tự gắn `onSessionChange` vào panel này; sau khi API xác nhận mở phiên,
StaffPage đọc lại phiên và hàng chờ (chốt thiết kế, mục 2). Khi không truyền
`sessionPanel`, khu vực phiên chỉ đọc và không có nút phiên giả.

`staff.api.js` giữ đúng phương thức của mock và DTO OpenAPI:

| Phương thức | API thật |
| --- | --- |
| `getCurrentSession()` | `GET /sessions/current` |
| `getWaitingQueue({sessionId})` | `GET /queue/waiting?sessionId=...` |
| `getCurrentQueue({sessionId})` | `GET /queue/current?sessionId=...` |
| `callNext({sessionId})` | `POST /queue/call-next`, body `{sessionId}` |
| `recall({ticketId})` | `POST /queue/tickets/{ticketId}/recall`, không body |
| `start({ticketId})` | `POST /queue/tickets/{ticketId}/start`, không body |
| `complete({ticketId})` | `POST /queue/tickets/{ticketId}/complete`, không body |
| `noShow({ticketId})` | `POST /queue/tickets/{ticketId}/no-show`, không body |

UI đọc `error.code` của `ApiError` (`http.js`). Ngoài các mã ở trên, `NOT_FOUND`
khi gọi số được báo là phiên không còn tồn tại; lỗi mạng hoặc mã khác báo chưa có
xác nhận. Màn hình đọc lại mỗi 3 giây khi đã có dữ liệu, không chạy lượt mới khi
lần đọc trước hoặc thao tác gọi chưa xong, dừng khi rời trang hoặc gặp 401/403
(chốt thiết kế, mục 3). Lượt polling không bật trạng thái đang tải để màn hình
không nhấp nháy; lỗi polling hiện cảnh báo dữ liệu cũ như tải lại thủ công.

## Thời gian T ghi vắng (2.17)

`GET /queue/current` trả `noShowTimeoutSeconds` (T, cấu hình
`NO_SHOW_TIMEOUT_SECONDS` ở server) và `serverTime`. `noShowTiming.js` tính hạn
ghi vắng = `lastCalledAt` + T theo đồng hồ máy chủ: lệch giữa `serverTime` và
đồng hồ trình duyệt được đo mỗi lần đọc, nên máy nhân viên chạy nhanh hay chậm
không làm mở nút sớm. Đếm ngược chỉ để hiển thị và khóa nút; máy chủ vẫn kiểm tra
lại T bằng đồng hồ PostgreSQL. Gọi lại đổi `lastCalledAt` nên T tính lại từ đầu.
Không có T từ máy chủ thì nút Ghi vắng khóa.

## Dữ liệu và cách thử trạng thái

Mock mặc định có quầy rảnh và các số 5, 6, 7 đang chờ. Các số cố định chỉ phục
vụ UI; mock không triển khai FIFO, quyền hoặc khóa giao dịch. Tải lại trang tạo
lại dữ liệu mock; không coi đây là mất dữ liệu backend.

Preview/test có thể truyền `api` để thử trạng thái; không có menu debug trong
màn hình người dùng:

```jsx
import { createStaffMockApi } from './features/staff/mocks/staff.mock.js';

const previewApi = createStaffMockApi({ scenario: 'called', delay: 250 });
<StaffPage api={previewApi} demo />
```

Prop `demo` hiện nhãn "Dữ liệu mô phỏng"; bản thật ở `/staff` không có nhãn này.

Các scenario: `default`, `called`, `registering`, `empty-queue`, `no-session`,
`stopped-session`, `load-error`, `counter-busy`, `queue-empty`, `invalid-state`,
`call-error`, `call-error-then-offline`, `unauthenticated`, `forbidden`,
`session-expired`. Ba scenario cuối dùng mã lỗi và envelope
`{error: {code, message}}` của 1.4 (`docs/modules/auth.md`). Tạo adapter ngoài component để tránh
khởi tạo lại sau mỗi render. Không coi mock là kiểm tra quyền ở server.

## Bằng chứng và phần chờ

- UI mock 1.16: `docs/testing/cases/1-16.md`, ảnh `docs/testing/evidence/1-16/`.
- Tích hợp thật 1.17: `docs/testing/cases/1-17.md`, E2E
  `tests/e2e/staff-flow.spec.js`, bằng chứng `docs/testing/evidence/1-17/`.
- Thao tác tiếp nhận 2.16: `docs/testing/cases/2-16.md`, E2E
  `tests/e2e/staff-lifecycle-flow.spec.js`, bằng chứng `docs/testing/evidence/2-16/`.
- Ghi vắng và xung đột 2.17: `docs/testing/cases/2-17.md`, E2E
  `tests/e2e/staff-conflict.spec.js`, bằng chứng `docs/testing/evidence/2-17/`.
