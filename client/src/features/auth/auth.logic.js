// Logic thuần (không React) để test bằng node --test.

// Khu vực của từng vai trò sau khi đăng nhập.
export const ROLE_HOME = { REPRESENTATIVE: '/patient', STAFF: '/staff' };

export function homeFor(role) {
  return ROLE_HOME[role] ?? '/';
}

export function validateLoginForm({ username, password }) {
  if (!String(username ?? '').trim()) return 'Vui lòng nhập tên đăng nhập.';
  if (!String(password ?? '')) return 'Vui lòng nhập mật khẩu.';
  return '';
}

export function loginErrorMessage(error) {
  if (error?.status === 401) return 'Tên đăng nhập hoặc mật khẩu không đúng.';
  if (error?.status === 400) return 'Vui lòng nhập đủ tên đăng nhập và mật khẩu.';
  if (error?.status === 403) return 'Yêu cầu bị từ chối. Hãy mở ứng dụng từ địa chỉ http://localhost:5173.';
  return 'Không đăng nhập được. Vui lòng kiểm tra kết nối và thử lại.';
}

// Phiên hết hạn hoặc chưa đăng nhập: màn hình khác dùng hàm này để báo cần đăng nhập kèm đường dẫn về /login (Sprint 1).
export function isUnauthenticated(error) {
  return error?.status === 401;
}

// WBS 2.5: cơ chế đăng xuất chung cho mọi màn hình (Đạt, Trung dùng lại, không tự viết riêng).
export function logoutErrorMessage(error) {
  if (error?.status === 403) return 'Yêu cầu bị từ chối. Hãy mở ứng dụng từ địa chỉ http://localhost:5173.';
  return 'Chưa đăng xuất được, phiên vẫn có thể còn hiệu lực. Vui lòng kiểm tra kết nối và thử lại.';
}

// Gọi API đăng xuất. 200 = máy chủ đã hủy phiên. 401 = phiên đã mất (tab khác đăng xuất, hết hạn):
// kết quả cuối cùng vẫn là chưa đăng nhập nên coi là xong. Lỗi khác (mạng, 5xx, 403): KHÔNG báo
// đã đăng xuất vì phiên có thể còn sống; trả lỗi để màn hình giữ nguyên và báo người dùng.
export async function performLogout(logout) {
  try {
    await logout();
    return { ok: true, alreadyEnded: false };
  } catch (error) {
    if (isUnauthenticated(error)) return { ok: true, alreadyEnded: true };
    return { ok: false, message: logoutErrorMessage(error) };
  }
}
