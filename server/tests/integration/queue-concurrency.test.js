import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

import { createQueueTestApp } from '../helpers/queue-test-app.js';

const REPEATS = 4;

function ok(response, status = 200) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  return response.body.data;
}

function rejected(response, status, code) {
  assert.equal(response.status, status, JSON.stringify(response.body));
  assert.equal(response.body.error?.code, code);
}

// Đảo thứ tự đưa yêu cầu vào hàng đợi khóa, không phụ thuộc thứ tự Promise.all.
async function compete(ctx, sessionId, round, first, second) {
  const reversed = round % 2 === 1;
  const results = await ctx.race(sessionId,
    reversed ? [second, first] : [first, second]);
  return reversed ? results.reverse() : results;
}

test('Task 3.10: queue concurrency and exceptions', {
  skip: !process.env.TEST_DATABASE_URL,
  timeout: 180000,
}, async (t) => {
  const ctx = await createQueueTestApp(t);
  const post = (path, cookie = ctx.staffOne, body) =>
    ctx.request('POST', path, cookie, body);
  const call = (sessionId, cookie = ctx.staffOne) =>
    post('/queue/call-next', cookie, { sessionId });
  const action = (ticketId, name, cookie = ctx.staffOne) =>
    post(`/queue/tickets/${ticketId}/${name}`, cookie);
  const cancel = (ticketId) => post(`/tickets/${ticketId}/cancel`, ctx.representative);

  await t.test('Fixture uses real login, issue, waiting and current APIs', async () => {
    const { sessionId, tickets } = await ctx.fixture();
    assert.deepEqual(tickets.map((ticket) => ticket.number), [1, 2]);
    const waiting = ok(await ctx.request('GET', `/queue/waiting?sessionId=${sessionId}`, ctx.staffOne));
    assert.deepEqual(waiting.tickets.map((ticket) => ticket.ticketId), tickets.map((ticket) => ticket.ticketId));
    const current = ok(await ctx.request('GET', `/queue/current?sessionId=${sessionId}`, ctx.staffTwo));
    assert.equal(current.ticket, null);
    assert.equal(current.noShowTimeoutSeconds, 60);
    for (const ticket of tickets) await ctx.history(ticket.ticketId, ['ISSUED']);
    await ctx.occupied(sessionId, 0);
  });

});
