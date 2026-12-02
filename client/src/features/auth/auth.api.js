import { http as defaultHttp } from '../../shared/api/http.js';

// Đường dẫn ghép sau /api/v1 (http.js). Body login đúng hợp đồng: chỉ username và password.
export function createAuthApi(http = defaultHttp) {
  return {
    login: (username, password, options) => http.post('/auth/login', { username, password }, options),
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
