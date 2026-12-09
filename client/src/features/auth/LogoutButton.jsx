import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from './auth.api.js';
import { performLogout } from './auth.logic.js';
import { sessionSync } from './authSession.js';
import './auth.css';

// WBS 2.5: nút đăng xuất dùng chung. Chỉ điều hướng về /login khi máy chủ đã xác nhận (hoặc phiên đã mất).
// Điều hướng làm màn hình bệnh nhân/quầy của TAB NÀY bị gỡ khỏi cây React (state bị bỏ). Các tab khác được
// báo qua sessionSync và được App.jsx vô hiệu hóa tương tự.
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
      sessionSync.announce(); // báo cho các tab khác cùng trình duyệt: dữ liệu của tài khoản này không còn hợp lệ
      onLoggedOut?.();
      navigate('/login', { replace: true });
      return;
    }
    setError(result.message);
    busyRef.current = false;
    setBusy(false);
  }

  return <span className="logout-control">
    <button type="button" className="logout-button" onClick={handleClick} disabled={busy} aria-busy={busy || undefined}>
      {busy ? 'Đang đăng xuất…' : 'Đăng xuất'}
    </button>
    {error && <span className="logout-error" role="alert">{error}</span>}
  </span>;
}
