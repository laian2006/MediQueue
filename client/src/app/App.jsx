import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import LogoutButton from '../features/auth/LogoutButton.jsx';
import { sessionSync } from '../features/auth/authSession.js';

// WBS 2.5: nút đăng xuất chung chỉ hiện ở hai khu vực cần đăng nhập.
const AUTHENTICATED_AREAS = ['/patient', '/staff'];
const SESSION_CHANGED_NOTICE = 'Tài khoản đã thay đổi hoặc đã đăng xuất ở tab khác. Dữ liệu cũ đã được xóa khỏi màn hình, vui lòng đăng nhập lại.';

export default function App({ sync = sessionSync }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [epoch, setEpoch] = useState(0);
  const [notice, setNotice] = useState('');
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  // WBS 2.5 r2: tab khác đăng nhập/đăng xuất làm phiên của tab này không còn đúng. Đổi `key` của cây
  // màn hình để MỌI state riêng (hồ sơ, phiếu, polling quầy) bị gỡ, các yêu cầu đang chạy bị hủy bởi
  // cleanup của effect và phản hồi muộn bị bỏ; rồi đưa về /login. Chỉ áp dụng cho màn hình cần đăng nhập,
  // không làm mất nội dung đang nhập ở /login hay xem bảng công khai.
  useEffect(() => sync.subscribe(() => {
    if (!AUTHENTICATED_AREAS.includes(pathnameRef.current)) return;
    setEpoch((n) => n + 1);
    setNotice(SESSION_CHANGED_NOTICE);
    navigate('/login', { replace: true });
  }), [sync, navigate]);

  useEffect(() => { if (pathname !== '/login') setNotice(''); }, [pathname]);

  return <>
    <header className="app-header"><Link to="/">MediQueue</Link><span>Đăng ký ngoại trú</span>
      {AUTHENTICATED_AREAS.includes(pathname) && <LogoutButton />}
    </header>
    {notice && <p className="session-notice" role="status">{notice}</p>}
    <AppRoutes key={epoch} />
  </>;
}
