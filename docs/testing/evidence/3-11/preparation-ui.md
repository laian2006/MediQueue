# Task 3.11 — Preparation staff UI checks

## Source and environment

- Date: 2026-12-13, Asia/Bangkok.
- Operator: assistant running the repository's existing browser tests in an isolated copy.
- Application source: main commit f7f0500af4d3a4e1f748e41d8154bb93c19fa19d.
- At preparation time, task 3.10 PR #70 is open at 9c238768b5cc4906843b372237d9339653682124. Its four changed files are tests and verification documents; this run tests the pinned main application code, not a future integrated 3.11 commit.
- Node.js: v26.13.0.
- PostgreSQL: 18.6.
- Browser: Chromium engine in installed Microsoft Edge, version 159.0.4402.55, launched by Playwright.
- Environment: real frontend, real HTTP API and PostgreSQL; a separate new database for each suite, migrated and seeded before execution, removed afterwards.
- No project file or database in the user's D:\MediQueue checkout was changed by these checks.

## Actual results

| Existing suite | Configuration | Passed | Failed | Skipped | Cancelled |
| --- | --- | ---: | ---: | ---: | ---: |
| tests/e2e/staff-flow.spec.js | T=60 seconds | 14 | 0 | 0 | 0 |
| tests/e2e/staff-lifecycle-flow.spec.js | T=60 seconds | 11 | 0 | 0 | 0 |
| tests/e2e/staff-conflict.spec.js | T=8 seconds, fast test configuration | 11 | 0 | 0 | 0 |

All three processes exited with code 0. Counts follow the Node TAP reporter and include parent tests. These are reused suites, not newly authored tests for task 3.11. No application bug was reproduced in these runs; no application fix is claimed.

## Commands and setup

For each suite, create its own fresh local test database and run the existing migrate/seed scripts. Launch the real API with DATABASE_URL pointing only to that temporary database, a test-only session secret and CLIENT_ORIGIN matching the test frontend. Launch Vite with API_PROXY_TARGET pointing to that API. Configure MEDIQUEUE_E2E_URL to the frontend, MEDIQUEUE_E2E_CHROMIUM to the installed browser, MEDIQUEUE_E2E_SHOTS to the screenshot directory and make Playwright available through the external test runtime.

Commands from the repository root, each against its own prepared application/database:

```text
node --test --test-reporter=tap tests/e2e/staff-flow.spec.js
node --test --test-reporter=tap tests/e2e/staff-lifecycle-flow.spec.js
node --test --test-reporter=tap tests/e2e/staff-conflict.spec.js
```

The first two API processes used NO_SHOW_TIMEOUT_SECONDS=60; the third used NO_SHOW_TIMEOUT_SECONDS=8. Do not run all three suites against one already-populated database or describe the third run as a T=60 timing result.

## Observations and screenshots

- The flow suite covers real calls, stale-window rejection and UI state recovery. [Counter-busy rejection at T=60](staff-conflict-t60.png).
- The lifecycle suite covers recall, start and completion, including release of the counter slot. [REGISTERING UI](staff-registering.png).
- The conflict suite covers no-show countdown, recall resetting T, stale-window conflicts, start/no-show competition and STOPPED handling. [Mobile countdown with T=8](staff-countdown-t8-mobile.png).

These screenshots use seeded/demo data. Raw generated logs are not committed. The reviewed totals and selected screenshots are the retained evidence.

## Remaining acceptance

- This is automated browser verification, not a meeting, review decision or manual cooperation session with Trung/Dat.
- Repeat relevant browser suites when application code changes; use the exact new tested commit in the evidence.
- Reviewer acceptance, task 3.10 merge, task 3.11 merge and verification of the resulting main commit remain separate steps.
- No load benchmark, cross-browser coverage or guarantee over all possible race schedules is established.
