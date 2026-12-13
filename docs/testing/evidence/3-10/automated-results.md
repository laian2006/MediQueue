# Task 3.10 automated evidence

- Tested commit: 6eeda704c1be9d9b9f039a8be598671c7313cc5c.
- Base main commit: f7f0500af4d3a4e1f748e41d8154bb93c19fa19d.
- Date/time: 2026-12-13 21:43:50 +07:00.
- Node.js: v26.13.0.
- PostgreSQL: 18.6.

PASS: all three groups completed with zero failures, skips and cancellations.

| Group | Status | Tests | Passed | Failed | Skipped | Cancelled |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Queue rules and no-show unit tests | PASS | 57 | 57 | 0 | 0 | 0 |
| Task 3.10 HTTP and PostgreSQL integration | PASS | 26 | 26 | 0 | 0 | 0 |
| All server regression tests | PASS | 371 | 371 | 0 | 0 | 0 |

This file contains aggregate results extracted from the completed local test processes. Raw UTF-8 logs remain outside the repository in the temporary log directory shown by the verification script; they are not committed. Read those logs before committing this extract. No database URL, password or session cookie is included here.

The new suite contains 25 subtests plus its parent test. Four race types are each exercised four times. Real HTTP and PostgreSQL are used; due timestamps and the audit failure are controlled test fixtures. Browser/UI verification remains separate.
