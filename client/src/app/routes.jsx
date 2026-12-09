import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { http } from '../shared/api/http.js';
import PublicBoardPage from '../features/public-board/PublicBoardPage.jsx';
import PatientPage from '../features/patient/PatientPage.jsx';
import { patientMockApi } from '../features/patient/mocks/patient.mock.js';
import StaffPage from '../features/staff/StaffPage.jsx';
import SessionPanel from "../features/sessions/SessionPanel.jsx";
import LoginPage from '../features/auth/LoginPage.jsx';

function HomePage() {
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    http.get('/health', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setStatus(data.status === 'ok' ? 'ready' : 'error'); })
      .catch(() => { if (!controller.signal.aborted) setStatus('error'); });
    return () => controller.abort();
  }, [attempt]);
  return <main className="app-home mq-container">
    <section className="app-hero" aria-labelledby="home-title">
      <div>
        <p className="app-kicker">Đăng ký ngoại trú</p>
        <h1 id="home-title">Lấy số dễ dàng.<br />Theo dõi rõ ràng.</h1>
        <p className="app-home-lead">Chọn hồ sơ, lấy số và theo dõi lượt đăng ký tại quầy.</p>
        <div className="app-home-actions">
          <Link className="mq-button" to="/login">Đăng nhập để lấy số</Link>
          <Link className="app-text-link" to="/board">Xem bảng gọi số</Link>
        </div>
        <p className="app-note">Dùng tài khoản được cấp. Bảng gọi số mở cho mọi người.</p>
      </div>
      <div className="app-ticket-illustration">
        <div className="app-sample-ticket mq-panel">
          <div className="app-sample-heading">
            <strong>Phiếu đăng ký</strong><span className="mq-badge mq-badge--info">Đang chờ</span>
          </div>
          <p className="app-sample-number">012</p>
        </div>
        <p className="app-note">Phiếu minh họa · Không dùng tại quầy</p>
      </div>
    </section>
    <div className="app-entry-grid">
      <section className="app-entry mq-panel" aria-labelledby="representative-title">
        <h2 id="representative-title">Dành cho người đại diện</h2>
        <p>Chọn hồ sơ được cấp quyền, lấy số hoặc hủy phiếu đang chờ.</p>
        <Link className="app-text-link" to="/login">Vào khu vực người bệnh</Link>
      </section>
      <section className="app-entry mq-panel" aria-labelledby="staff-entry-title">
        <h2 id="staff-entry-title">Dành cho nhân viên</h2>
        <p>Quản lý phiên, gọi số và tiếp nhận theo thứ tự.</p>
        <Link className="app-text-link" to="/login">Đăng nhập nhân viên</Link>
      </section>
    </div>
    <section className="app-connection mq-panel" aria-labelledby="connection-title">
      <h2 id="connection-title">Trạng thái kết nối</h2>
      <p className={`app-connection-status app-connection-status--${status}`} role="status">
        {status === 'loading' ? 'Đang kiểm tra kết nối…'
          : status === 'ready' ? 'Hệ thống sẵn sàng. Cơ sở dữ liệu đã kết nối.'
            : 'Chưa kết nối được hệ thống. Vui lòng thử lại.'}
      </p>
      {status === 'error' && <button type="button" className="mq-button mq-button--secondary" onClick={() => setAttempt((n) => n + 1)}>Thử lại</button>}
    </section>
    <p><Link className="app-text-link" to="/patient-demo">Xem thử giao diện người bệnh (dữ liệu mô phỏng)</Link></p>
  </main>;
}

export default function AppRoutes() {
  return <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/board" element={<PublicBoardPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/patient" element={<PatientPage key="patient" />} />
    <Route path="/staff" element={<StaffPage sessionPanel={<SessionPanel />} />} />
    <Route path="/patient-demo" element={<PatientPage key="patient-demo" api={patientMockApi} demo />} />
    <Route path="*" element={<main className="app-home mq-container"><h1>Không tìm thấy trang</h1><Link className="app-text-link" to="/">Về trang chủ</Link></main>} />
  </Routes>;
}
