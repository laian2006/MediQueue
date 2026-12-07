import { http as defaultHttp } from '../../shared/api/http.js';
import { sessionSync } from './authSession.js';

// Đường dẫn ghép sau /api/v1 (http.js). Body login đúng hợp đồng: chỉ username và password.
export function createAuthApi(http = defaultHttp, { onSessionChange = () => sessionSync.announce() } = {}) {
  return {
    // WBS 2.5 r2: đăng nhập thành công đổi tài khoản, báo cho các tab khác vô hiệu hóa dữ liệu cũ.
    login: async (username, password, options) => {
      const response = await http.post('/auth/login', { username, password }, options);
      onSessionChange();
      return response;
    },
    me: (options) => http.get('/auth/me', options),
    // WBS 2.5: không gửi body (server trả 400 nếu có). Thành công: { data: null }.
    logout: (options) => http.post('/auth/logout', undefined, options),
  };
}

export const authApi = createAuthApi();

// Dùng cho màn hình chọn hồ sơ của Đạt: trả { data: [{ patientId, code, displayName }] }.
export const patientsApi = {
  list: (options) => defaultHttp.get('/patients', options),
};
