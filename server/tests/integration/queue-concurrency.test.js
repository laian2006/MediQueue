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

  // STEP 4: gọi/gọi và gọi/hủy.
  for (let round = 0; round < REPEATS; round += 1) {
    await t.test(`Call/call: one FIFO winner, round ${round + 1}`, async () => {
      const { sessionId, tickets } = await ctx.fixture();
      const responses = await compete(ctx, sessionId, round,
        () => call(sessionId, ctx.staffOne),
        () => call(sessionId, ctx.staffTwo));
      const successes = responses.filter((response) => response.status === 200);
      const failures = responses.filter((response) => response.status !== 200);
      assert.equal(successes.length, 1);
      assert.equal(failures.length, 1);
      assert.equal(ok(successes[0]).ticketId, tickets[0].ticketId);
      rejected(failures[0], 409, 'COUNTER_BUSY');
      assert.equal((await ctx.history(tickets[0].ticketId, ['ISSUED', 'CALLED'])).status, 'CALLED');
      assert.equal((await ctx.history(tickets[1].ticketId, ['ISSUED'])).status, 'WAITING');
      await ctx.occupied(sessionId, 1);
    });

    await t.test(`Call/cancel: exactly one valid outcome, round ${round + 1}`, async () => {
      const { sessionId, tickets: [ticket] } = await ctx.fixture(1);
      const [called, cancelled] = await compete(ctx, sessionId, round,
        () => call(sessionId), () => cancel(ticket.ticketId));
      if (called.status === 200) {
        assert.equal(ok(called).ticketId, ticket.ticketId);
        rejected(cancelled, 409, 'INVALID_STATE');
        assert.equal((await ctx.history(ticket.ticketId, ['ISSUED', 'CALLED'])).status, 'CALLED');
        await ctx.occupied(sessionId, 1);
      } else {
        assert.equal(ok(cancelled).ticket.status, 'CANCELLED');
        rejected(called, 409, 'QUEUE_EMPTY');
        assert.equal((await ctx.history(ticket.ticketId, ['ISSUED', 'CANCELLED'])).status, 'CANCELLED');
        await ctx.occupied(sessionId, 0);
      }
    });
  }

  // STEP 5: bắt đầu/ghi vắng và gọi lại/ghi vắng.
  for (let round = 0; round < REPEATS; round += 1) {
    await t.test(`Start/no-show: no reverse transition, round ${round + 1}`, async () => {
      const { sessionId, tickets: [ticket] } = await ctx.fixture(1);
      ok(await call(sessionId));
      await ctx.makeCalledTicketDue(ticket.ticketId);
      const [started, absent] = await compete(ctx, sessionId, round,
        () => action(ticket.ticketId, 'start', ctx.staffOne),
        () => action(ticket.ticketId, 'no-show', ctx.staffTwo));
      const startWon = started.status === 200;
      ok(startWon ? started : absent);
      rejected(startWon ? absent : started, 409, 'INVALID_STATE');
      const stored = await ctx.history(ticket.ticketId,
        ['ISSUED', 'CALLED', startWon ? 'STARTED' : 'NO_SHOW']);
      assert.equal(stored.status, startWon ? 'REGISTERING' : 'NO_SHOW');
      await ctx.occupied(sessionId, startWon ? 1 : 0);
    });

    await t.test(`Recall/no-show: timeout is rechecked under the lock, round ${round + 1}`, async () => {
      const { sessionId, tickets: [ticket] } = await ctx.fixture(1);
      ok(await call(sessionId));
      await ctx.makeCalledTicketDue(ticket.ticketId);
      const before = await ctx.readTicket(ticket.ticketId);
      const [recalled, absent] = await compete(ctx, sessionId, round,
        () => action(ticket.ticketId, 'recall', ctx.staffOne),
        () => action(ticket.ticketId, 'no-show', ctx.staffTwo));
      if (recalled.status === 200) {
        assert.equal(ok(recalled).ticketId, ticket.ticketId);
        rejected(absent, 409, 'NO_SHOW_TOO_EARLY');
        assert.ok(absent.body.error.details.remainingSeconds >= 1);
        assert.ok(absent.body.error.details.remainingSeconds <= 60);
        const stored = await ctx.history(ticket.ticketId, ['ISSUED', 'CALLED', 'RECALLED']);
        assert.equal(stored.status, 'CALLED');
        assert.ok(stored.last_called_at > before.last_called_at);
        await ctx.occupied(sessionId, 1);
      } else {
        ok(absent);
        rejected(recalled, 409, 'INVALID_STATE');
        const stored = await ctx.history(ticket.ticketId, ['ISSUED', 'CALLED', 'NO_SHOW']);
        assert.equal(stored.status, 'NO_SHOW');
        assert.deepEqual(stored.last_called_at, before.last_called_at);
        await ctx.occupied(sessionId, 0);
      }
    });
  }

});
