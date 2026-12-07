# Review 2.9 và 2.17 — 30/11/2026

An kiểm tra hai PR Ready và giữ nguyên PR #16 Draft. Căn cứ CONTRIBUTING, WBS, thiết kế chung, hợp đồng API và các bình luận bàn giao. Dùng DB thử riêng, không thay hoặc reset DB phát triển; không đổi T mặc định của nhóm.

## Đức Anh — 2.9, PR #35

Head `177b242afae298a5411f696ce5a4bdf6a3f44145`, nền `main@4b1b2f8`. Đọc đủ ba tệp thay đổi và đối chiếu service hàng đợi. Hai assertion về số lượng yêu cầu thắng trước stop được bỏ vì không phải bất biến nghiệp vụ. `stopRace` vẫn kiểm phản hồi, số phiếu/sự kiện/bộ đếm, mọi ISSUED trước stopped_at và từ chối cấp sau stop; C-04 vẫn kiểm phiên STOPPED đã commit.

Windows, Node 26.13.1, PostgreSQL 18.6, public rỗng, 100 kết nối: backend **319/319**, bộ tranh chấp chạy thêm hai lần **8/8**, không fail/skip. [Backend](../evidence/2-3-2026-11-30/pr35-backend.txt), [lần 1](../evidence/2-3-2026-11-30/pr35-concurrency-1.txt), [lần 2](../evidence/2-3-2026-11-30/pr35-concurrency-2.txt).

An [Approve](https://github.com/laian2006/MediQueue/pull/35#pullrequestreview-6105511432) và merge [#35](https://github.com/laian2006/MediQueue/pull/35) tại `0bffb65f51d1319e701b90221a17d2339540b426`. Không đổi mã nghiệp vụ. Biên bản review mã sau merge tự phân biệt với thao tác Approve GitHub; giờ thực tế, trao đổi review và hoạt động sprint vẫn cần bằng chứng. Không chốt toàn bộ 2.9 chỉ từ PR này.

## Trung — 2.17, PR #36

Head `a97b228a65d7a37e5fe8826deb3384e1b2258899`, ghép thử với main có #35 không conflict. Nút Ghi vắng chỉ hiện cho CALLED và khóa khi chưa đủ T; countdown dùng lastCalledAt/T và offset serverTime. Server vẫn kiểm tra thời gian. Gọi lại tính T mới; lỗi NO_SHOW_TOO_EARLY giữ remainingSeconds; từ chối/mất phản hồi không báo thành công giả và tải lại trạng thái. Giữ SessionPanel/currentSession/onSessionChange, không đổi server/schema/package.

Kiểm tra độc lập trên bản ghép, cùng môi trường PostgreSQL 18.6, mỗi bộ E2E có DB riêng migrate/seed:

- Client **20/20**, [log](../evidence/2-3-2026-11-30/pr36-client-tests.txt); build đạt, [log](../evidence/2-3-2026-11-30/pr36-client-build.txt).
- Backend **319/319**, không fail/skip, [log](../evidence/2-3-2026-11-30/pr36-backend.txt).
- E2E ghi vắng/xung đột **11/11**, T=8 giây theo cấu hình app thử, [log](../evidence/2-3-2026-11-30/pr36-conflict-e2e.txt).
- Hồi quy T=60: lifecycle **11/11**, staff **12/12**, session **7/7**, session-queue **4/4** với chờ thật 60 giây. [Lifecycle](../evidence/2-3-2026-11-30/pr36-lifecycle-e2e.txt), [staff](../evidence/2-3-2026-11-30/pr36-staff-e2e.txt), [session](../evidence/2-3-2026-11-30/pr36-session-e2e.txt), [session-queue](../evidence/2-3-2026-11-30/pr36-sessionqueue-e2e.txt).

An [Approve](https://github.com/laian2006/MediQueue/pull/36#pullrequestreview-6105535187) và merge [#36](https://github.com/laian2006/MediQueue/pull/36) tại `13e6f700b09cc5066da007decf6c32e35d9ff767`. Cây tệp main giống bản ghép đã kiểm thử. An thực hiện review/nghiệm thu; không ghi thay Đạt rằng đã review.

Chạy lại bộ ghi vắng/xung đột trên main sau merge: **11/11**, T=8, không fail/skip. [Log main](../evidence/2-3-2026-11-30/main-conflict-e2e.txt). Công cụ bị ngắt kết nối trong lúc chạy; đã kiểm tra log và trạng thái tiến trình trước khi làm tiếp, không chạy lặp lại hoặc tính kết quả hai lần. Cluster thử đã dừng. Thời gian khởi động công cụ/Vite không phải số đo p95 hay kết quả thử tải.

## Giới hạn và bàn giao

- Countdown phía client là ước lượng, chịu độ trễ mạng/snapshot và thay đổi đồng hồ; không cam kết sai lệch tối đa 1 giây. Quy tắc server không bị vượt qua. Ca mất kết nối của E2E mới chặn trước khi request tới server, không chứng minh mất phản hồi sau commit.
- Bộ xung đột UI mới chạy T=8; hồi quy backend/phiên chạy T=60 thật. Không mô tả thành đã chạy toàn bộ bộ xung đột với T=60.
- API-14 tác giả báo 404 thay vì 500 thuộc điều kiện fixture/public đã được đối chứng ở review 27/11. DB thử mới/public rỗng đạt; giữ log gốc, không sửa assertion hay nghiệp vụ phiếu để làm xanh test.
- UI logout/chuyển tài khoản (#29), giao diện hủy #16 Draft, 2.19/2.20 và hồ sơ sự kiện/giờ thực tế vẫn chờ. Sprint 2 kết thúc theo kế hoạch ngày 29/11; không tự dời việc sang Sprint 3 hoặc chốt Done toàn sprint.
