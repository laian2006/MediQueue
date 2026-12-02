import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from './auth.api.js';
import { performLogout } from './auth.logic.js';
import './auth.css';

// WBS 2.5: nút đăng xuất dùng chung. Chỉ điều hướng về /login khi máy chủ đã xác nhận (hoặc phiên đã mất).
// Điều hướng làm màn hình bệnh nhân/quầy bị gỡ khỏi cây React nên state riêng của tài khoản cũ bị bỏ,
// và tài khoản kế tiếp đăng nhập sẽ mount màn hình mới từ đầu.
export default function LogoutButton({ api = authApi, onLoggedOut }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  async function handleClick() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    const result = await performLogout(() => api.logout());
    if (result.ok) {
      onLoggedOut?.();
      navigate('/login', { replace: true });
      return;
    }
    setError(result.message);
    busyRef.current = false;
    setBusy(false);
  }

  return <span className="logout-control">
    <button type="button" className="logout-button" onClick={handleClick} disabled={busy}>
      {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
    </button>
    {error && <span className="logout-error" role="alert">{error}</span>}
  </span>;
}
