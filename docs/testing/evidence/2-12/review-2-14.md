# Task 2.14 — Patient interface review

- Review date: 2026-12-13 (Asia/Bangkok).
- Review owner for task 2.12: Ho Sy Hoang Anh.
- Execution method: assistant-assisted source review and automated local test execution at the owner's request.
- Reviewed branch: task/2.14.
- Reviewed commit: `9fe3ca5d3673985faf92e3bb4307db3d39062e4a`.
- PR: https://github.com/laian2006/MediQueue/pull/16
- PR state observed: merged; merge commit prefix `5ce2538`.

## Files reviewed

- client/src/features/patient/PatientPage.jsx
- client/src/features/patient/usePatientTicket.js
- client/src/features/patient/patient.api.js
- client/src/features/patient/components/TicketCard.jsx
- tests/e2e/patient-cancel.spec.js
- tests/e2e/patient-flow.spec.js

## Environment

- Node.js: v26.13.0.
- PostgreSQL: 18.6.
- Browser: installed Microsoft Edge 159.0.4402.55, launched headlessly by Playwright.
- Mobile viewport used by the existing tests: 360 x 800.
- Client and server came from the same reviewed commit.
- A fresh migrated and seeded local application database was used before each E2E suite.
- A separate empty database was used for server tests.
- No application or test source files were modified.

## Actual results

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Server suite | 319 | 0 | 0 |
| Client unit tests | 20 | 0 | 0 |
| patient-flow.spec.js | 5 | 0 | 0 |
| patient-cancel.spec.js | 1 | 0 | 0 |

Client production build: passed.

The five patient-flow tests include four child tests and the parent test.
The cancellation suite reports one top-level test containing multiple assertions; it is not one test per scenario below.

## Verified behavior

- UI cancellation succeeds for WAITING in OPEN and STOPPED.
- Cancellation of a ticket ahead updates waitingAhead through polling.
- Offline mode retains old data, displays its stale state and disables cancellation.
- Reconnection clears the stale indication after a successful refresh.
- Real call-next is triggered before a cancellation request: cancellation returns 409 and the UI refreshes to CALLED.
- Early no-show returns NO_SHOW_TOO_EARLY.
- After waiting the real default T=60 seconds, no-show succeeds and the UI displays NO_SHOW.
- Read-only audit verification confirms ISSUED, CALLED, NO_SHOW with no false CANCELLED event for the contested ticket.
- Profile switching and API logout clear protected ticket/profile data in the tested flow.
- Retry preserves patientId, sessionId and requestId and recovers the existing ticket.
- The tested mobile flow has no horizontal overflow; the demo remains a separate mock flow.
- Source inspection confirms scoped responses, AbortController cleanup and sequential polling scheduled after reads.

## Conclusion and limits

- No blocking defect was found in the reviewed source and executed suites.
- Backend eligibility and UI integration were verified using real APIs and PostgreSQL, not SQL-manufactured CALLED/NO_SHOW states in E2E.
- This is not an exhaustive accessibility, browser compatibility, performance or security audit.
- Cleanup of every possible timing interleaving was inspected in source but not exhaustively dynamically tested.
- No GitHub approval or comment was submitted on behalf of the owner.

## Evidence

- e2e-214-cancel-screenshots/patient-offline-mobile.png
- e2e-214-cancel-screenshots/patient-called-conflict-mobile.png
- e2e-214-cancel-screenshots/patient-no-show-mobile.png
- Local execution records: server-214.txt, client-214.txt, e2e-214-flow.txt and e2e-214-cancel.txt.
