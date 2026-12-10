import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from './auth.api.js';
import { homeFor, loginErrorMessage, validateLoginForm } from './auth.logic.js';
import './auth.css';

// WBS 3.5 (chuẩn UI 09/12/2026, Issue #47): desktop hai vùng giới thiệu/form, mobile một cột.
// Logic đăng nhập giữ nguyên từ 1.4/2.5: gửi bằng Enter, chống gửi lặp, xóa mật khẩu khi lỗi, đi đúng khu vực theo role.
// Không có chọn vai trò, tự đăng ký hay quên mật khẩu vì API chưa có.
const STEPS = [
  ['Chọn đúng hồ sơ', 'Chỉ thao tác với hồ sơ bạn được cấp quyền.'],
  ['Lấy số và theo dõi', 'Trạng thái được cập nhật từ hệ thống.'],
  ['Đến quầy khi được gọi', 'Theo dõi số trên phiếu hoặc bảng công khai.'],
];

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;
    const problem = validateLoginForm({ username, password });
    if (problem) { setError(problem); return; }
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await authApi.login(username.trim(), password);
      navigate(homeFor(data.user.role), { replace: true });
    } catch (err) {
      setPassword('');
      setError(loginErrorMessage(err));
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const invalid = error ? true : undefined;
  const describedBy = error ? 'login-error' : undefined;

  return <main className="login-page">
    <div className="login-layout">
      <section className="login-intro" aria-labelledby="login-intro-title">
        <p className="login-eyebrow">CHÀO MỪNG ĐẾN MEDIQUEUE</p>
        <h1 id="login-intro-title">Bắt đầu lượt<br />đăng ký của bạn.</h1>
        <p className="login-lead">Đăng nhập bằng tài khoản được cấp. Hệ thống đưa bạn đến đúng khu vực theo vai trò.</p>
        <ol className="login-steps">
          {STEPS.map(([title, text], index) => <li key={title}>
            <span className="login-step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div><strong>{title}</strong><p>{text}</p></div>
          </li>)}
        </ol>
      </section>

      <section className="login-card" aria-labelledby="login-title">
        <span className="login-eyebrow">TÀI KHOẢN ĐƯỢC CẤP</span>
        <h2 id="login-title">Đăng nhập</h2>
        <p className="login-muted">Người đại diện hoặc nhân viên</p>
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor="login-username">Tên đăng nhập</label>
          <input id="login-username" name="username" value={username} autoComplete="username"
            placeholder="Nhập tên đăng nhập" aria-invalid={invalid} aria-describedby={describedBy}
            onChange={(e) => setUsername(e.target.value)} disabled={submitting} autoFocus />
          <label htmlFor="login-password">Mật khẩu</label>
          <input id="login-password" name="password" type="password" value={password} autoComplete="current-password"
            placeholder="Nhập mật khẩu" aria-invalid={invalid} aria-describedby={describedBy}
            onChange={(e) => setPassword(e.target.value)} disabled={submitting} />
          {error && <p id="login-error" className="login-error" role="alert">{error}</p>}
          <button type="submit" className="login-submit" disabled={submitting}>
            {submitting ? 'Đang đăng nhập…' : <>Đăng nhập <span aria-hidden="true">→</span></>}
          </button>
        </form>
        <p className="login-note">Tài khoản và hồ sơ do nhóm cấp sẵn. Chưa có chức năng tự đăng ký tài khoản.</p>
        <hr className="login-divider" />
        <Link className="login-link" to="/board">Xem bảng gọi số không cần đăng nhập →</Link>
      </section>
    </div>
  </main>;
}
