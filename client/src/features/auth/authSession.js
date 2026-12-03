// WBS 2.5 (sửa sau review r2): mọi tab cùng trình duyệt dùng chung MỘT cookie phiên. Khi một tab
// đăng nhập hoặc đăng xuất, các tab khác đang hiển thị dữ liệu của tài khoản cũ phải bị vô hiệu hóa,
// nếu không chúng vẫn hiện hồ sơ/phiếu cũ cho đến khi tải lại (máy chủ vẫn chặn quyền, nhưng dữ liệu
// đã tải còn nằm trên màn hình).
//
// Cách làm: mỗi lần đăng nhập/đăng xuất thành công, tab đó ghi một "phiên bản phiên" ngẫu nhiên vào
// localStorage. Tab khác nhận sự kiện `storage` (hoặc khi tab được focus/hiện lại, so sánh lại) và nếu
// phiên bản khác với phiên bản tab đó đã biết thì gọi onChange. Không cần gọi mạng, không lưu thông
// tin cá nhân (chỉ một chuỗi ngẫu nhiên).
export const SESSION_VERSION_KEY = 'mediqueue.auth.session-version';

function defaultStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function createSessionSync({
  storage = defaultStorage(),
  target = globalThis,
  doc = globalThis.document,
  random = () => globalThis.crypto.randomUUID(),
} = {}) {
  const read = () => {
    try { return storage?.getItem(SESSION_VERSION_KEY) ?? null; } catch { return null; }
  };
  let known = read();

  return {
    // Gọi sau khi đăng nhập hoặc đăng xuất thành công ở tab này.
    announce() {
      known = random();
      // Nếu trình duyệt chặn localStorage thì các tab khác chỉ biết khi API trả 401/403.
      try { storage?.setItem(SESSION_VERSION_KEY, known); } catch { /* bỏ qua */ }
    },
    // onChange chạy khi một tab KHÁC đổi phiên. Trả về hàm hủy đăng ký.
    subscribe(onChange) {
      const check = (value) => {
        if (value == null || value === known) return;
        known = value;
        onChange();
      };
      const onStorage = (event) => { if (event.key === SESSION_VERSION_KEY) check(event.newValue); };
      const onFocus = () => check(read());
      const onVisible = () => { if (doc?.visibilityState === 'visible') check(read()); };
      target?.addEventListener?.('storage', onStorage);
      target?.addEventListener?.('focus', onFocus);
      doc?.addEventListener?.('visibilitychange', onVisible);
      return () => {
        target?.removeEventListener?.('storage', onStorage);
        target?.removeEventListener?.('focus', onFocus);
        doc?.removeEventListener?.('visibilitychange', onVisible);
      };
    },
  };
}

export const sessionSync = createSessionSync();
