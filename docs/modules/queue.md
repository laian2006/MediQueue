# Queue module

Owner: Ho Sy Hoang Anh. This document describes the existing implementation reviewed during task 3.11. The shared state contract is [ticket-state-machine.md](../architecture/ticket-state-machine.md); endpoint schemas are defined in [OpenAPI](../api/openapi.yaml).

## Responsibility and integration

The queue module reads the waiting/current counter state and performs staff reception actions. Shared middleware authenticates the actor and requires the STAFF role. Ticket issuing and representative cancellation remain in the tickets module.

Implementation: server/src/modules/queue/. Application configuration passes noShowTimeoutSeconds to the service. The staff UI calls these endpoints through its existing API client.

## Endpoints

All paths have the prefix /api/v1 and require authenticated STAFF access.

| Method and path | Input | Successful data |
| --- | --- | --- |
| GET /queue/waiting | Query sessionId | tickets: WAITING tickets ordered by number |
| GET /queue/current | Query sessionId | ticket or null, noShowTimeoutSeconds and serverTime |
| POST /queue/call-next | JSON object containing sessionId | Called Ticket DTO |
| POST /queue/tickets/{ticketId}/recall | Path UUID; no body/query | Same ticket/number; refreshed lastCalledAt |
| POST /queue/tickets/{ticketId}/start | Path UUID; no body/query | REGISTERING Ticket DTO |
| POST /queue/tickets/{ticketId}/complete | Path UUID; no body/query | COMPLETED Ticket DTO |
| POST /queue/tickets/{ticketId}/no-show | Path UUID; no body/query | NO_SHOW Ticket DTO after the timeout |

Success envelope: {data}. Business errors use {error:{code,message,details?}}. Queue operations return the shared Ticket DTO; they do not allocate another number.

## Existing state rules

| Action | Source | Destination | TicketEvent action |
| --- | --- | --- | --- |
| Call next | WAITING | CALLED | CALLED |
| Recall | CALLED | CALLED | RECALLED |
| Start registration | CALLED | REGISTERING | STARTED |
| Complete registration | REGISTERING | COMPLETED | COMPLETED |
| Mark absent | CALLED with elapsed T | NO_SHOW | NO_SHOW |

Representative cancellation is WAITING -> CANCELLED and is handled by the tickets module. COMPLETED, CANCELLED and NO_SHOW are terminal states. COMPLETED means registration completed, not medical examination completed.

CALLED and REGISTERING occupy the counter. At most one ticket may occupy the counter in a session. Call-next selects the smallest WAITING number in that session when the counter is free. OPEN and STOPPED permit processing existing tickets; STOPPED prevents issuing new ones. CLOSED sessions reject queue operations.

## Time and concurrency

- Default T is 60 seconds, controlled by the shared NO_SHOW_TIMEOUT_SECONDS configuration. At exactly T, no-show is allowed; before T it is rejected with NO_SHOW_TOO_EARLY and remainingSeconds.
- The server decides using PostgreSQL time after acquiring the locks. A browser countdown is an estimate, not authorization to mark absent.
- Recall preserves identity/number and refreshes lastCalledAt; the no-show timeout starts again.
- No-show requires an explicit staff action; it does not happen automatically.
- All competing writers lock QueueSession before Ticket and recheck the state after waiting for the lock.
- Ticket changes and their TicketEvent are committed in one transaction. A failure to persist the event rolls back the ticket update.
- A partial unique database index also enforces the single occupied counter slot.

## Error handling

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | VALIDATION_ERROR | Invalid UUID, input shape or unsupported request data |
| 401 | UNAUTHENTICATED | Login required |
| 403 | FORBIDDEN | Actor lacks staff permission |
| 404 | NOT_FOUND | Session or ticket does not exist |
| 409 | COUNTER_BUSY | A CALLED/REGISTERING ticket occupies the counter |
| 409 | QUEUE_EMPTY | No waiting ticket can be called |
| 409 | INVALID_STATE | The current session/ticket state rejects the action |
| 409 | NO_SHOW_TOO_EARLY | The latest call has not reached T |
| 500 | INTERNAL_ERROR | Generic system failure, handled by shared middleware |

The UI must read current server state after an operation or rejection. A lost response does not prove the transaction failed; do not show confirmed success without a successful response. See [staff.md](staff.md) for UI behavior.

## Regression and handoff

- Existing FIFO/lifecycle rules: server/src/modules/queue/__tests__/queue.rules.test.js.
- Existing timing/configuration cases: server/src/modules/queue/__tests__/no-show.test.js.
- Existing queue API cases: server/tests/integration/queue.test.js.
- Inherited 3.10 races/exceptions: server/tests/integration/queue-concurrency.test.js.
- Existing staff browser suites: tests/e2e/staff-flow.spec.js, staff-lifecycle-flow.spec.js and staff-conflict.spec.js. Each suite requires its own fresh seeded test database and running application; do not run them together against one populated database.
- [3.10 report](../testing/cases/3-10.md) and [3.11 report](../testing/cases/3-11.md) record execution evidence. A passing inherited test suite is not proof that a new defect was fixed.

For an actual 3.11 defect, link the real Issue and its reproduction to the added test and fix commit. Reviewer approval, integration into main and verification of that main commit are separate handoff steps.

## Sprint 3 documentation and review update — 3.12

Reviewed on 2026-12-13 against main f7f0500af4d3a4e1f748e41d8154bb93c19fa19d and the separately pinned 3.10/3.11 branches. The current main runtime already implements these queue rules; the dedicated 3.10 suite and 3.11 module/report files are still pending in PR #70/#71.

- [Queue requirements and acceptance criteria](../requirements/queue.md) consolidate the existing contract without changing APIs, state transitions or schema.
- [3.12 review record](../testing/cases/3-12.md) links independent patient/cancellation/account-isolation checks on main and Dat's 3.13/3.14 handoffs.
- Reused backend results and newly executed browser/client results have separate source commits and execution labels; they are not interchangeable evidence.
- Staff browser preparation evidence remains in 3.11. No new staff browser run is claimed by the patient review reports.
- Reviewer confirmation, final-main integration, actual hours and sprint event evidence remain explicit acceptance items.
