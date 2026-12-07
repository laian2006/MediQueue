import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionSync, SESSION_VERSION_KEY } from '../authSession.js';
import { createAuthApi } from '../auth.api.js';

// Giả lập hai tab của cùng một trình duyệt: chung storage, mỗi tab có target/doc riêng.
function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), map };
}
function fakeEventTarget() {
  const handlers = new Map();
  return {
    addEventListener: (type, fn) => handlers.set(type, [...(handlers.get(type) ?? []), fn]),
    removeEventListener: (type, fn) => handlers.set(type, (handlers.get(type) ?? []).filter((h) => h !== fn)),
    dispatch: (type, event = {}) => (handlers.get(type) ?? []).forEach((fn) => fn(event)),
    count: (type) => (handlers.get(type) ?? []).length,
  };
}
function makeTab(storage, ids) {
  const target = fakeEventTarget();
  const doc = Object.assign(fakeEventTarget(), { visibilityState: 'visible' });
  let n = 0;
  const sync = createSessionSync({ storage, target, doc, random: () => ids[n++] });
  return { sync, target, doc };
}

test('WBS 2.5 r2: a login/logout in tab B invalidates tab A through the storage event', () => {
  const storage = fakeStorage();
  const a = makeTab(storage, ['a1']);
  const b = makeTab(storage, ['b1']);
  let changes = 0;
  a.sync.subscribe(() => { changes += 1; });
  b.sync.announce();
  assert.equal(storage.map.get(SESSION_VERSION_KEY), 'b1');
  a.target.dispatch('storage', { key: SESSION_VERSION_KEY, newValue: 'b1' });
  assert.equal(changes, 1);
});

test('WBS 2.5 r2: the tab that announced does not invalidate itself', () => {
  const storage = fakeStorage();
  const a = makeTab(storage, ['a1']);
  let changes = 0;
  a.sync.subscribe(() => { changes += 1; });
  a.sync.announce();
  a.target.dispatch('focus');
  a.doc.dispatch('visibilitychange');
  a.target.dispatch('storage', { key: SESSION_VERSION_KEY, newValue: 'a1' });
  assert.equal(changes, 0);
});

test('WBS 2.5 r2: a missed storage event is caught when the tab regains focus or becomes visible', () => {
  const storage = fakeStorage();
  const a = makeTab(storage, ['a1']);
  const b = makeTab(storage, ['b1']);
  let changes = 0;
  a.sync.subscribe(() => { changes += 1; });
  b.sync.announce();
  a.target.dispatch('focus');
  assert.equal(changes, 1);
  a.target.dispatch('focus');
  assert.equal(changes, 1, 'the same version is reported once');
  b.sync.announce();
  a.doc.visibilityState = 'hidden';
  a.doc.dispatch('visibilitychange');
  assert.equal(changes, 1, 'a hidden tab does not recheck');
  a.doc.visibilityState = 'visible';
  a.doc.dispatch('visibilitychange');
  assert.equal(changes, 2);
});

test('WBS 2.5 r2: a tab opened before any announce still detects the first change', () => {
  const storage = fakeStorage();
  const a = makeTab(storage, ['a1']);
  const b = makeTab(storage, ['b1']);
  let changes = 0;
  a.sync.subscribe(() => { changes += 1; });
  b.sync.announce();
  a.target.dispatch('storage', { key: SESSION_VERSION_KEY, newValue: 'b1' });
  assert.equal(changes, 1);
});

test('WBS 2.5 r2: unrelated storage keys, cleared values and unsubscribed tabs are ignored', () => {
  const storage = fakeStorage();
  const a = makeTab(storage, ['a1']);
  let changes = 0;
  const stop = a.sync.subscribe(() => { changes += 1; });
  a.target.dispatch('storage', { key: 'other', newValue: 'x' });
  a.target.dispatch('storage', { key: SESSION_VERSION_KEY, newValue: null });
  assert.equal(changes, 0);
  stop();
  assert.equal(a.target.count('storage'), 0);
  assert.equal(a.target.count('focus'), 0);
  assert.equal(a.doc.count('visibilitychange'), 0);
  a.target.dispatch('storage', { key: SESSION_VERSION_KEY, newValue: 'zzz' });
  assert.equal(changes, 0);
});

test('WBS 2.5 r2: blocked or missing storage never throws', () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const a = makeTab(broken, ['a1']);
  assert.doesNotThrow(() => a.sync.announce());
  assert.doesNotThrow(() => a.sync.subscribe(() => {})());
  const none = createSessionSync({ storage: null, target: null, doc: null, random: () => 'x' });
  assert.doesNotThrow(() => none.announce());
  assert.doesNotThrow(() => none.subscribe(() => {})());
});

test('WBS 2.5 r2: a successful login announces a session change, a failed login does not', async () => {
  let announced = 0;
  const ok = createAuthApi({ post: async () => ({ data: { user: { role: 'REPRESENTATIVE' } } }) }, { onSessionChange: () => { announced += 1; } });
  await ok.login('rep_a', 'x');
  assert.equal(announced, 1);
  const fail = createAuthApi({ post: async () => { throw Object.assign(new Error('bad'), { status: 401 }); } }, { onSessionChange: () => { announced += 1; } });
  await assert.rejects(() => fail.login('rep_a', 'bad'));
  assert.equal(announced, 1);
});
