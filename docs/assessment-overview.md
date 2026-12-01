# Assessment Overview

## Project summary
This assessment covers a claims management application built as a three-tier system:
- Frontend: Next.js app
- BFF: Spring Boot backend for authentication and API orchestration
- Claims service: Spring Boot domain service with validation, RBAC, and claim processing

The app includes:
- cookie-based authentication mediated through the BFF
- Keycloak-backed token handling
- Redis cache for dashboard analytics
- Kafka/WebSocket realtime updates
- admin vs claimant-specific routes and behaviors

The corresponding Playwright automation implementation is located under the project framework folder. It includes UI, API, and WebSocket checks. A shared fixture creates per-test folders under `test-results/Logs`, `test-results/Screenshots`, and `test-results/Videos`; existing folders for a test are replaced when it starts. Playwright trace and other diagnostic output remain in its generated per-test folders under `playwright-output`. The admin-flow and claim-workflow specs also capture labeled screenshots at key steps.

## Live validation evidence
The live comparison stack used for these checks is UI `http://localhost:3101`, BFF `http://localhost:8190`, and Claims Service `http://localhost:8181`. Playwright tests authenticate through the UI using the configured role fixtures.

Observed in live runs:
- Unauthenticated `/claims` access redirects to `/login`.
- Valid claimant and admin logins succeed; the corresponding claims and admin dashboard routes load.
- A claimant cannot access the admin dashboard.
- Refresh returns `204` and renews both auth cookies.
- Valid admin status changes and realtime delivery work.
- The logout UI redirects to `/login`, but the access and refresh cookies remain; a subsequent protected `/api/claims` request returns `200`.
- Submitting a future-dated claim returns `500` instead of the documented validation response `400`.
- A targeted 2026-12-01 claimant-A/claimant-B request for a claim returns `500` instead of `403`.
- An illegal `REJECTED -> APPROVED` transition returns `500` instead of `400`.
- Repeated dashboard stats requests report `cacheHit: false`; totals matched the list endpoints in the same run.

These are results from the local comparison stack, not claims about other deployments.

## Risk overview
The highest-risk areas are:
1. Authentication and authorization boundaries
2. Claim submission and validation logic
3. Error mapping across the BFF and Claims Service
4. Admin status transitions and claim data integrity
5. Dashboard cache correctness and realtime event handling

### Risk matrix
Likelihood below reflects only the observed test/source evidence; it is not a statistical failure rate. Priority ranks what to investigate or fix first.

| Risk | Likelihood evidence | Impact | Priority |
|---|---|---|---|
| Logout leaves a valid authenticated session | Reproduced in the logout test | High: a user who logs out remains able to use protected APIs | P0 |
| Claim validation and non-owner errors are translated to `500` | Reproduced for a future date; claimant B's request for claimant A's claim returned 500 in a targeted rerun | Medium: client errors become server errors and break API contract handling | P0 |
| Illegal claim status transition returns `500` | Reproduced; claim remained in `REJECTED` | Medium: expected rule rejection is mapped to a server error; state remained unchanged in this run | P0 |
| Dashboard cache does not report a hit | Repeatedly reproduced; requests returned fresh counts | Medium: expected cache path/invalidation behavior is unavailable | P1 |
| WebSocket accepts a query-string token | Source code observation; valid-token exposure not tested | High potential impact if URLs are logged or exposed | P1 investigation |

## Code review findings
### Strengths
- The architecture is clear and layered in a sensible way
- Validation logic is concentrated in the domain model
- RBAC is enforced in controller and use-case layers
- Frontend route protection exists even though it is only a UX guard

### Areas of concern
- WebSocket auth can accept a token from a URL query parameter
- Auto-provisioning catches broad exceptions and may mask backend failures
- Admin flows depend on service-account token reliability
- Cookies are insecure for production-style deployments unless configured appropriately

These are source-review observations; they are not all independently reproduced as live vulnerabilities. In particular, the WebSocket query-token fallback is a code-level security concern, not proof that a token was leaked or exploited.

## Test priorities
The first set of tests should cover:
- login/logout
- route protection
- claim validation
- admin status updates
- dashboard stats
- realtime updates

## Automation results
The current framework discovers 38 tests in four spec files. Retained full-suite artifacts dated 2026-12-01 show 33 passed and 5 failed: API 10/14, authentication 5/6, admin/realtime 6/6, and claim workflow 12/12. The earlier 2026-11-30 full run also recorded 33 passed and 5 failed. A targeted claimant-A/claimant-B rerun on 2026-12-01 returned HTTP 500 instead of the expected 403. Playwright configuration uses one worker and zero retries.

| Suite | Result | Observed failures |
|---|---:|---|
| API (`claims-api.spec.js`) | 10 passed, 4 failed of 14 | Future-date validation, non-owner error mapping, illegal-transition error mapping, dashboard cache hit/stale assertions |
| Authentication (`auth.spec.js`) | 5 passed, 1 failed of 6 | Logout leaves auth cookies active and protected API access succeeds |
| Admin/dashboard/realtime (`admin-flow.spec.js`) | 6 passed of 6 | None in this run |
| Claim workflow (`claims-workflow.spec.js`) | 12 passed of 12 | None in this run |

**Latest retained full-suite result: 33 passed, 5 failed out of 38 on 2026-12-01.** There was no retry (`retries: 0`). The targeted API-12 rerun also failed on the 500-versus-403 response. Detailed steps and contract comparisons are in [Playwright-Test-Case-Inventory.txt](./Playwright-Test-Case-Inventory.txt); standardized live records are in [Defect-Log-Standardized.md](./Defect-Log-Standardized.md), and source-review risks remain in [assessment-defect-log.md](./assessment-defect-log.md).

The best use of time is to automate the strong risk triggers first and avoid broad low-value coverage.

## Recommended next steps
1. Fix logout/session invalidation and verify that protected requests fail after logout.
2. Correct BFF/Claims Service error mapping for claim validation, ownership denial, and illegal status transitions.
3. Investigate the observed dashboard cache misses and verify repeat, stale, and bypass behavior. A specific Redis deserialization cause is not confirmed by the latest test output.
4. Correct the BFF error mapping for non-owner requests, then rerun API-12 with two claimant identities.
5. Treat the WebSocket query-token fallback as a separate code-review security concern and validate its intended auth policy.

## Conclusion
The primary happy paths and realtime checks work in the observed local environment, but the live runs reproduce session invalidation, error-contract, and cache behavior defects. The source review also identifies security and reliability risks that need separate confirmation. The current 38-test suite is not green: 33 passed and 5 failed.
