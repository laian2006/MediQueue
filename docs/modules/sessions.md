# Mô đun phiên — task 1.1, 1.2, 2.1 và 2.2 của An

## Phạm vi đã triển khai

- Migration `database/migrations/002_sessions.sql` tạo QueueSession đúng thiết kế v1.0.
- `GET /api/v1/sessions/current`: tài khoản đã xác thực đọc phiên OPEN/STOPPED, không có trả `200 {"data":null}`.
- `POST /api/v1/sessions`: chỉ STAFF mở một phiên OPEN, bộ đếm 0; trả 201. Còn OPEN hoặc STOPPED trả `409 SESSION_ALREADY_ACTIVE`.
- Hai API dùng DTO sáu trường: sessionId, status, lastIssuedNumber, openedAt, stoppedAt, closedAt. Thời gian UTC ISO 8601; thời gian chưa có là null.
- Task 1.2 ghép `SessionPanel` vào `/staff` qua prop `sessionPanel` của `StaffPage`. Task 2.1/2.2 bổ sung ngừng và đóng phiên theo phần bàn giao Sprint 2 bên dưới.

## Giao diện quản lý phiên (1.2)

- `client/src/features/sessions/session.api.js` xác minh vai trò bằng `/auth/me` và dùng `http.js` để đọc `/sessions/current` hoặc mở bằng `POST /sessions`. PostgreSQL và middleware phía server quyết định kết quả.
- Nhân viên mở được phiên khi máy chủ trả `data: null`. Panel đọc lại phiên khi bấm **Tải lại phiên** hoặc quay lại cửa sổ. Khi bị 409 hoặc mất phản hồi mở phiên, panel đọc lại trạng thái và chỉ báo mở thành công sau khi nhận phản hồi POST thành công.
- Task 1.17 đã nối API thật. `StaffPage` nhận `<SessionPanel />` từ route `/staff`, truyền `onSessionChange` và `currentSession` từ bản đọc định kỳ. Callback tải lại phiên và hàng đợi sau thao tác hoặc sau khi đối chiếu xung đột. Các lần đọc cũ được bảo vệ ở `StaffPage` bằng số thứ tự tải.
- Xem [ca thử 1.2](../testing/cases/1-2.md) để chạy lại bằng tài khoản giả lập và PostgreSQL riêng.

## Vì sao không thể mở trùng

Migration dùng unique index `uq_queue_sessions_single_active` trên hằng số 1, chỉ áp dụng cho OPEN/STOPPED. Cả hai trạng thái cùng chia sẻ một khóa; không dùng UNIQUE(status), vì cách đó vẫn cho phép một OPEN và một STOPPED.

Mở phiên là một INSERT nguyên tử qua pool chung. Không dùng chuỗi “SELECT thấy trống rồi INSERT” để quyết định độc quyền, vì hai yêu cầu có thể cùng thấy trống. PostgreSQL cho một INSERT thành công và chặn các yêu cầu còn lại. Service chỉ chuyển lỗi 23505 của đúng index trên thành 409; các lỗi DB khác chuyển đến middleware lỗi chung.

Không xóa phiên cũ khi mở mới, không lưu phiên trong biến toàn cục. Mỗi phiên mới có UUID và bộ đếm mặc định 0. Không cần TicketEvent cho mở phiên; người và thời điểm mở nằm trên QueueSession.

## Phân lớp và vị trí tệp

- `session.routes.js`: Router Express, quyền truy cập, kiểm tra body, mã HTTP và JSON. Phản hồi không lưu cache.
- `session.service.js`: quyền ở mức nghiệp vụ, mở/đọc phiên và ánh xạ xung đột một phiên chưa đóng.
- `session.repository.js`: SQL tham số hóa qua `db.query`; không tự tạo pool hoặc kết nối mới.
- `session.dto.js`: chuyển snake_case sang đúng sáu trường camelCase, không trả người mở hay cột nội bộ.
- `session.errors.js`: lỗi nghiệp vụ của mô đun; lỗi không biết chuyển cho error handler chung.

## Ghép với Hưng và Trực

Hưng bàn giao `authenticate` và `requireStaff`. Sau xác thực, `req.user` phải có `{userId, role}` lấy từ server session, không lấy từ body, query hoặc header do người dùng tự khai. GET cho cả STAFF và REPRESENTATIVE; POST chỉ STAFF. Service kiểm tra lại người thao tác để tránh bỏ qua quyền khi gọi trực tiếp. Cookie, thời hạn 8 giờ, PostgreSQL auth store và Origin do phần xác thực/khung chung đảm nhiệm.

Trực cung cấp pool PostgreSQL chung, parser JSON, error handler và đăng ký router tại `/api/v1/sessions`. Ví dụ ghép trong app/routes của Trực; các biến db/authenticate/requireStaff là đầu ra thật của khung và auth:

```js
import { createSessionRepository } from '../modules/sessions/session.repository.js';
import { createSessionService } from '../modules/sessions/session.service.js';
import { createSessionRouter } from '../modules/sessions/session.routes.js';

const repository = createSessionRepository(pool);
const sessionService = createSessionService({ repository, pool });
app.use('/api/v1/sessions', createSessionRouter({
  sessionService,
  authenticate,
  requireStaff,
}));
```

Đọc/mở dùng repository đã truyền; ngừng/đóng dùng `withTransaction` chung và repository trên đúng client được giữ trong giao dịch. Chữ ký đọc/mở của các caller cũ vẫn được hỗ trợ.

Đăng ký `express.json()` trước router và middleware lỗi sau router. Thiếu middleware xác thực/quyền làm router báo lỗi khởi tạo; không có chế độ bỏ qua auth. Lỗi hệ thống phải trả 500 với thông báo chung, không trả SQL, mật khẩu hoặc stack trace. Mã lỗi xác thực dùng UNAUTHENTICATED/FORBIDDEN; đầu vào sai dùng VALIDATION_ERROR.

POST không có trường đầu vào. Chấp nhận không body hoặc JSON `{}` để tương thích lớp HTTP chung; từ chối trường khác, mảng, null, JSON hỏng và text. Người mở luôn lấy từ `req.user.userId`. Có body thì gửi Content-Type application/json; client trình duyệt vẫn tuân theo kiểm tra Origin của khung chung.

### Migration

Chạy qua quy trình migration do Trực chốt: 001_identity của Hưng trước 002_sessions. Bảng `users.user_id` phải là UUID; mở/ngừng/đóng có FK tới users. Runner quản lý transaction và lịch sử áp dụng; không chạy lặp tệp 002 hoặc tự sửa tệp đã áp dụng lên DB dùng chung.

Migration đã có cột phục vụ sprint 2. Khi ngừng/đóng phải cập nhật đồng thời status, người, thời điểm và updated_at. CLOSED phải có thông tin đã ngừng và đã đóng; ngừng/đóng không sớm hơn các mốc trước đó. Điều kiện hết phiếu và khóa QueueSession khi cập nhật thuộc task 2.1.

Đức Anh dùng `queue_sessions.session_id` cho Ticket ở migration 003; khóa dòng QueueSession trước khi cấp số. Không đổi tên cột hoặc tự mở phiên từ mô đun Ticket. Trung dùng GET hiện tại và panel của An ở 1.2; không tạo API phiên khác.

## Kiểm thử và chạy lại

Từ thư mục `server`, unit test dùng Node, không cần DB hay Express:

```bash
node --test src/modules/sessions/__tests__/session.service.test.js
```

Để chạy API/DB test, cần Express và pg trong dependency của server, một PostgreSQL test riêng và URL do bạn cấu hình. Trực quản lý package.json/lockfile; task 1.1 không tự thay bộ công cụ của nhóm. Sau khi khung đó có đủ dependency:

```bash
TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/mediqueue_test' \
node --test src/modules/sessions/__tests__/session.service.test.js tests/integration/sessions.test.js
```

Thay URL mẫu bằng DB test của máy. Tài khoản test cần quyền tạo schema. Test tạo schema `mq_sessions_test_<UUID>` riêng, chạy fixture và migration 002 trong schema đó, rồi xóa đúng schema đó. Không chạy trên DB bệnh viện hoặc dữ liệu thật. Nếu thiếu TEST_DATABASE_URL, test tích hợp ghi SKIP; không được ghi là đã pass.

`server/tests/fixtures/sessions.identity.sql` chỉ tạo users tối thiểu trong schema test vì 001 chưa có. Header x-test-actor chỉ tồn tại trong test harness để giả lập middleware; không phải cơ chế đăng nhập hoặc ví dụ dùng cho ứng dụng thật. Không sao chép fixture/auth double này vào app, migration 001 hoặc seed chính thức.

Kết quả kiểm thử lần này nằm tại `docs/testing/cases/1-1.md`.

## Đối chiếu bàn giao và nghiệm thu ngày 23/11/2026

Mã phiên hiện có trên `main@d1e3210`. Các điểm tích hợp đã được kiểm tra trong hồ sơ 1.1/1.2 và 2.1/2.2:

- Middleware xác thực thật, migration 001 và các vai trò STAFF/REPRESENTATIVE đã tích hợp.
- Router, pool, JSON parser, xử lý lỗi và Origin đã ghép vào app chung. API stop/close được kiểm tra qua cookie đăng nhập thật.
- Migration/seed trên database thử mới và các ca mở/ngừng/đóng đồng thời đã có bằng chứng.
- API 2.10/2.11 được dùng trong E2E phiên với thời gian chờ thật T=60 giây, gồm hoàn tất/ghi vắng/hủy hết phiếu rồi đóng/mở phiên mới.
- Trực review phần An trên [Issue 2.1](https://github.com/laian2006/MediQueue/issues/23), [Issue 2.2](https://github.com/laian2006/MediQueue/issues/24) và [Issue 2.3](https://github.com/laian2006/MediQueue/issues/25). Trạng thái review tiếp tục cập nhật theo phản hồi thực tế.

Khi chốt Done, đối chiếu AC, bằng chứng trên main và phản hồi review. Giờ thực tế do An ghi theo công việc đã thực hiện; 6 giờ ở kế hoạch là ước lượng.

## Bàn giao Sprint 3 — 3.1 và 3.2, ngày 07/12/2026

3.1 đã ghép tại `a1c93a6`, mã kiểm thử `69e341f`: test phiên 39/39,
backend đầy đủ 336/336 và session UI 9/9. Đã dùng API start/complete thật
thay SQL fixture, thêm đóng/mở đồng thời, phiếu cuối hoàn tất đua đóng,
rollback cập nhật và dãy số mới không làm mất lịch sử cũ.
[Hồ sơ 3.1](../testing/cases/3-1.md).

3.2 sửa [lỗi #45](https://github.com/laian2006/MediQueue/issues/45) tại
`ff02856`, ghép `c5a09d1`: SessionPanel giới hạn chờ mỗi thao tác ghi và
lượt đọc đối chiếu riêng 10 giây bằng AbortSignal; tín hiệu rời màn hình
vẫn hủy cả hai. Hết chờ ghi không có nghĩa máy chủ chưa commit: giữ thông
báo chưa xác nhận, đọc lại bằng deadline mới, không tự POST lại. Hết chờ
đọc mở lại nút tải lại. Không đổi API/schema/server/dependency hoặc giao
diện props với StaffPage của Trung.

Ca hồi quy mới `tests/e2e/session-recovery.spec.js` giữ request thật không
trả lời: trước sửa hai ca thất bại, sau sửa 3/3 đạt; luồng cũ vẫn 9/9,
client 31/31 và build đạt. [Hồ sơ/bằng chứng 3.2](../testing/cases/3-2.md),
[hướng dẫn vận hành](../demo/session-guide.md).

Trực 3.20 nhận cùng commit main cho nguồn/seed/tài liệu/test; chạy theo
tests/README với DB thử riêng. Giữ T=60 cho hồi quy mặc định; không dùng
thời gian chờ mạng của panel để thay T ghi vắng của queue. Chưa chứng minh
thử tải hoặc mọi trình duyệt từ những ca này. Không có migration mới.

## UI SessionPanel cập nhật ngày 09 tháng 12 năm 2026

Theo [Issue UI #47](https://github.com/laian2006/MediQueue/issues/47), An chuyển SessionPanel thành toolbar có CSS riêng `features/sessions/sessions.css`, dùng class `session-*`/`mq-*`, không phụ thuộc `staff-*`. Phần kiểm soát request, API, props `currentSession`/`onSessionChange` và quy tắc phiên giữ nguyên. Số đã cấp hiển thị tối thiểu ba chữ số; khi bộ đếm bằng 0 ghi Chưa cấp số trong phiên.

Tokens chung do Trực điều phối; biến CSS có fallback đúng chuẩn trong phạm vi panel để chờ ghép style chung. Trung tiếp tục truyền SessionPanel như cũ, không sao chép component hoặc viết lại logic phiên. [Hồ sơ và ảnh kiểm tra](../testing/cases/3-3.md). Đây là bàn giao UI của An, chưa xác nhận tất cả UI hoặc toàn bộ 3.3/3.20 Done.

## Tài liệu kỹ thuật tham khảo

Ghi nhận 07/12/2026: An áp dụng ngoại lệ phần leader đã chỉ đạo, tự kiểm tra/
nghiệm thu qua Issue và commit, không mở PR; không ghi thành approval của Trực.
Kết quả phiên hiện hành: API/DB 35/35, session E2E 7/7, session-queue E2E 4/4
với T=60 thật. [Hồ sơ 2.1](../testing/cases/2-1.md),
[2.2](../testing/cases/2-2.md), [tổng kết leader](../sprints/sprint-2.md).

- [PostgreSQL: partial unique indexes](https://www.postgresql.org/docs/18/indexes-partial.html).
- [node-postgres: parameterized queries](https://node-postgres.com/features/queries).
- [Express: routing and Router](https://expressjs.com/en/guide/routing/).

## Bàn giao Sprint 2 ngày 18/11/2026

- `POST /sessions/{sessionId}/stop` chỉ dành cho STAFF. OPEN thành STOPPED; STOPPED gọi lại trả 200 với nguyên người/thời điểm. CLOSED trả 409 `INVALID_STATE`.
- `POST /sessions/{sessionId}/close` chỉ dành cho STAFF. OPEN trả 409 `INVALID_STATE`; STOPPED còn WAITING, CALLED hoặc REGISTERING trả 409 `ACTIVE_TICKETS_REMAIN`; hết phiếu hoạt động mới CLOSED. CLOSED gọi lại trả nguyên phiên 200. Phiên cũ và bộ đếm được lưu lại.
- Hai API chấp nhận không body hoặc `{}`. UUID sai trả 400, không tìm thấy trả 404. Cùng DTO sáu trường, cùng xác thực cookie, Origin và `Cache-Control: no-store` như API mở phiên.
- Thứ tự khóa là QueueSession trước Ticket, thống nhất với cấp số, gọi số và hủy. Khóa phiên được giữ đến khi commit/rollback. Thời điểm ngừng/đóng lấy từ câu UPDATE sau khi có khóa. Không thêm TicketEvent cho đổi trạng thái phiên.
- SessionPanel chỉ hiện Ngừng trong OPEN và Đóng trong STOPPED. Các nút bị khóa lúc gửi; phản hồi thành công được đọc lại qua API. Khi mất phản hồi, hiển thị chưa xác nhận và tải lại trạng thái. Bản polling từ StaffPage đồng bộ thay đổi ở cửa sổ khác.
- [AC phiên](../requirements/sessions.md), [kiểm thử 2.1](../testing/cases/2-1.md) và [kiểm thử 2.2](../testing/cases/2-2.md) ghi phạm vi và kết quả. Ngày 21/11, An đã kiểm tra FF 2.11 bằng API thật với mốc T=60 giây, hoàn tất/ghi vắng/hủy hết phiếu rồi đóng/mở phiên mới. Bộ tích hợp đạt 4/4. Trung tiếp tục kiểm tra lại SessionPanel khi ghép các nút tiếp nhận 2.16/2.17.
