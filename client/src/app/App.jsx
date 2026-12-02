import { Link, useLocation } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import LogoutButton from '../features/auth/LogoutButton.jsx';

// WBS 2.5: nút đăng xuất chung chỉ hiện ở hai khu vực cần đăng nhập.
const AUTHENTICATED_AREAS = ['/patient', '/staff'];

export default function App() {
  const { pathname } = useLocation();
  return <>
    <header className="app-header"><Link to="/">MediQueue</Link><span>Đăng ký ngoại trú</span>
      {AUTHENTICATED_AREAS.includes(pathname) && <LogoutButton />}
    </header>
    <AppRoutes />
  </>;
}
