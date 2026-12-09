import assert from 'node:assert/strict';
import test from 'node:test';
import {
  homeFor, isUnauthenticated, loginErrorMessage, logoutErrorMessage, performLogout, validateLoginForm,
} from '../auth.logic.js';
import { createAuthApi } from '../auth.api.js';
import { createHttpClient } from '../../../shared/api/http.js';

test('each role goes to its own area; unknown role goes home', () => {
  assert.equal(homeFor('REPRESENTATIVE'), '/patient');
  assert.equal(homeFor('STAFF'), '/staff');
  assert.equal(homeFor('ADMIN'), '/');
  assert.equal(homeFor(undefined), '/');
});

test('form validation asks for both fields; the password is not trimmed', () => {
  assert.match(validateLoginForm({ username: '  ', password: 'x' }), /tên đăng nhập/);
  assert.match(validateLoginForm({ username: 'rep_a', password: '' }), /mật khẩu/);
  assert.equal(validateLoginForm({ username: 'rep_a', password: ' ' }), '');
});

test('error messages: wrong credentials, bad input, forbidden origin, network', () => {
  assert.match(loginErrorMessage({ status: 401 }), /không đúng/);
  assert.match(loginErrorMessage({ status: 400 }), /nhập đủ/);
  assert.match(loginErrorMessage({ status: 403 }), /localhost:5173/);
  assert.match(loginErrorMessage(new TypeError('fetch failed')), /kết nối/);
  assert.doesNotMatch(loginErrorMessage({ status: 401 }), /rep_a|password/i);
});

test('only 401 counts as unauthenticated', () => {
  assert.equal(isUnauthenticated({ status: 401 }), true);
  assert.equal(isUnauthenticated({ status: 403 }), false);
  assert.equal(isUnauthenticated(null), false);
});

test('WBS 2.5: logout succeeds when the server confirms', async () => {
  let calls = 0;
  const result = await performLogout(async () => { calls += 1; return { data: null }; });
  assert.deepEqual(result, { ok: true, alreadyEnded: false });
  assert.equal(calls, 1);
});

test('WBS 2.5: a 401 on logout means the session is already gone, so it counts as done', async () => {
  const result = await performLogout(async () => { throw Object.assign(new Error('x'), { status: 401 }); });
  assert.deepEqual(result, { ok: true, alreadyEnded: true });
});

test('WBS 2.5: network, 5xx and 403 errors are NOT reported as logged out', async () => {
  for (const error of [new TypeError('fetch failed'), Object.assign(new Error('x'), { status: 500 }),
    Object.assign(new Error('x'), { status: 403 })]) {
    const result = await performLogout(async () => { throw error; });
    assert.equal(result.ok, false);
    assert.ok(result.message.length > 0);
  }
  assert.match(logoutErrorMessage(new TypeError('fetch failed')), /chưa đăng xuất/i);
  assert.match(logoutErrorMessage({ status: 403 }), /localhost:5173/);
});

test('WBS 2.5: authApi.logout posts to /auth/logout with no body and credentials', async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return new Response(JSON.stringify({ data: null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const authApi = createAuthApi(createHttpClient({ baseUrl: 'http://x.test/api/v1', fetchImpl }));
  assert.deepEqual(await authApi.logout(), { data: null });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'http://x.test/api/v1/auth/logout');
  assert.equal(seen[0].init.method, 'POST');
  assert.equal(seen[0].init.body, undefined, 'logout must not send a body');
  assert.equal(seen[0].init.credentials, 'include');
  assert.equal(new Headers(seen[0].init.headers).has('Content-Type'), false);
});
