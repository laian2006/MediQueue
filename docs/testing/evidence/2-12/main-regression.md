# Current main — Regression verification for task 2.12

- Execution date: 2026-12-13 (Asia/Bangkok).
- Main commit: `f7f0500af4d3a4e1f748e41d8154bb93c19fa19d`.
- Execution: assistant-operated isolated local review checkout at Ho Sy Hoang Anh's request.
- Node.js: v26.13.0.
- PostgreSQL: 18.6.
- Browser: Microsoft Edge 159.0.4402.55 via Playwright, headless, 360 x 800.

## Results actually obtained in this session

| Check | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Complete server suite | 345 | 0 | 0 |
| Complete client unit suite | 31 | 0 | 0 |
| patient-flow.spec.js | 5 | 0 | 0 |
| patient-cancel.spec.js | 1 | 0 | 0 |

Client production build: passed.

The E2E cancellation scenario took approximately 75 seconds, including the real T=60 waiting period. The server and client used ports 5410 and 5210; configured origin and Vite API proxy were aligned.

## What the executed checks establish

- Current-main server tests passed, including existing queue timing, lifecycle, cancellation, authorization and transaction checks.
- The real patient E2E verified cancellation in OPEN/STOPPED, polling position, offline/recovery, call/cancel conflict, no-show, profile switching and API logout.
- The patient-flow regression verified permitted profile selection, retry after an unconfirmed issue, recovery without duplicate issuance and related existing assertions.
- No application source was changed for this verification.

## Source comparison

- Cancellation service is unchanged from task/2.13 at 7484d3e.
- Patient API and polling hook are unchanged from task/2.14 at 9fe3ca5.
- Current main has subsequent patient-page, TicketCard and CSS presentation changes, including padded ticket numbers. Therefore branch test results and main regression are recorded independently.

## Evidence and boundaries

- e2e-main-cancel-screenshots/patient-offline-mobile.png
- e2e-main-cancel-screenshots/patient-called-conflict-mobile.png
- e2e-main-cancel-screenshots/patient-no-show-mobile.png
- Local execution records: server-main.txt, client-main.txt, e2e-main-flow.txt and e2e-main-cancel.txt.
- Every database created by this review runner was removed after its corresponding run.
- The user's D:/MediQueue checkout was not switched, edited, committed or pushed.
- Existing GitHub review results were read for context; they were not counted as new test runs.
- This does not establish load-test targets, complete browser coverage, manual approval, sprint participation or actual student work hours.
