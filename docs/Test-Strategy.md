# TEST STRATEGY

## Insurance Claims Application

**Prepared by:** QA Automation Team  
**Document version:** 1.0  
**Date:** 1 December 2026  
**Reviewers / approvers:** To be confirmed  
**Assessment status:** In progress — known failures remain open

### Current assessment snapshot

The JavaScript Playwright suite currently discovers 38 tests across API and browser flows. The latest complete live run, on 30 November 2026, passed 33 tests and failed 5. A targeted claimant-to-claimant ownership rerun on 1 December also returned HTTP 500 instead of the expected HTTP 403. The full suite has not been rerun since that targeted update. This document records observed evidence; it does not represent a release approval.

## Contents

1. Purpose
2. Objectives
3. Scope
4. Test Levels and Types
5. Test Approach
6. Test Automation Strategy
7. Test Environments and Test Data
8. Roles and Responsibilities
9. Defect Management
10. Risks and Mitigation
11. Metrics and Reporting
12. Release Criteria
13. Tools
Appendix A. Test Priority and Next 2–3 Hours

## 1. Purpose

This strategy defines how the claims application will be assessed using risk-based manual review and JavaScript Playwright automation. It identifies the behaviors to test, the evidence to collect, the current limitations, and the proposed release-readiness gates.

The application has a Next.js user interface, a Spring Boot backend-for-frontend (BFF), and a Spring Boot Claims Service. Authentication uses cookies and JWT processing; the reviewed architecture also includes Redis dashboard caching and Kafka/WebSocket status updates.

## 2. Objectives

- Verify authentication, logout, refresh, and role-based access across UI and API boundaries.
- Protect claim confidentiality by checking claimant ownership with separate claimant identities.
- Validate claim submission rules and permitted admin status transitions.
- Verify dashboard aggregation, cache hit/bypass/flush behavior, and freshness after data changes.
- Confirm authenticated realtime status delivery, reconnection, and rejection of missing or invalid WebSocket credentials.
- Capture reproducible results and artifacts, distinguish live defects from code-review risks, and prioritize remediation.

## 3. Scope

### In scope

- Authentication: valid admin and claimant login, invalid login, logout, refresh, and protected routes.
- Authorization: claimant denial from admin routes/APIs, admin dashboard and user-list API access, and claimant-to-claimant claim ownership.
- Claim lifecycle: valid submission; amount boundaries (amount must be greater than 0 and no more than 1,000,000); future incident date; description and location length limits; and claim retrieval.
- Admin lifecycle: allowed and disallowed status transitions, response status/body, and persisted status after rejected transitions.
- Dashboard: totals compared with available list APIs; normal cache behavior, hit, bypass, flush, and stale-versus-fresh checks.
- Realtime: status event delivery, reconnect behavior, and missing/invalid-token WebSocket handshake checks.
- Source review of route guards, BFF/service error mapping, cache handling, and token integration as supporting risk evidence.

### Out of scope or not established

- Production, staging, UAT, and CI environments have not been evidenced in the reviewed materials.
- Database-direct assertions are not part of the current dashboard tests; totals are compared with API list results.
- Natural token expiry and automatic refresh/retry are not simulated; refresh is tested by calling the refresh endpoint.
- The admin users API is covered, but the admin users-page UI is not.
- Performance/load, accessibility, broad browser/device, and external identity-provider certification are not established by this suite.
- A review-step server-error case uses a mocked response and is not proof of a live backend behavior.

## 4. Test Levels and Types

| Level / type | Application in this assessment |
|---|---|
| Source/code review | Identify authorization, exception-mapping, cookie, cache, and WebSocket design risks. Code observations are labeled separately from reproduced defects. |
| API integration | Exercise authentication and claim/admin/dashboard endpoints through Playwright API requests against the running application. |
| UI end-to-end | Use Chromium to validate user-visible login, navigation, claim submission, admin actions, and dashboard controls. |
| Cross-service / realtime | Verify observable BFF-to-service outcomes and WebSocket events/reconnection against the live local stack. |
| Regression | Rerun focused cases after a correction, then the relevant suite and full suite. |
| Exploratory | Investigate unexpected responses and compare observed behavior to the documented contract; preserve exact request/response evidence. |

Unit/component suites in the application repositories are not included in the 38-test Playwright count and were not established as part of this assessment.

## 5. Test Approach

### Risk-based order

Start with security and data-integrity boundaries, followed by core claim rules, then dashboard and realtime behavior. Each test should assert one primary business outcome and the corresponding HTTP/UI result. Negative cases must verify both the response and, where relevant, that stored state did not change.

### Test design and execution

- Use independent admin, claimant A, and claimant B identities where the role or ownership boundary requires them.
- Create test claims through supported application flows or APIs; avoid depending on a fixed claim identifier.
- Assert documented response contracts (for example 400 for invalid input and 403 for forbidden access), not just “request failed.”
- For rejected status changes, verify the prior status remains unchanged.
- For dashboard comparisons, identify the data source and timing; distinguish cache-hit, bypass, and updated-data observations.
- Run targeted suites first for diagnosis. Run the full suite after fixes to detect regressions.
- Preserve logs, result summaries, screenshots, videos, and Playwright diagnostics. Do not treat artifacts as proof beyond the assertion and environment that produced them.

### Priority definitions

| Priority | Meaning |
|---|---|
| P0 | Security boundary or core business behavior; must be exercised before a release decision. |
| P1 | Important integration/cache/realtime behavior; investigate after P0 blockers and include in the release regression set. |
| P2 | Broader compatibility, usability, and non-critical edge coverage; schedule after the immediate assessment. |

### Risk matrix

Likelihood is based on the observed local runs and source inspection only; it is not a statistical failure rate. Severity and priority are assessment judgments, not confirmed production impact.

| Risk | Likelihood evidence | Impact | Priority / response |
|---|---|---|---|
| Logout leaves an authenticated session usable | Reproduced: auth cookies remained and a protected request returned 200 after logout | High — session may remain usable after the user believes they logged out | P0 — inspect logout request/response and verify cookie/session invalidation |
| Another claimant’s claim lookup maps to 500 rather than 403 | Reproduced with separate claimant A and B identities; no claim payload was returned | High — authorization boundary has an incorrect error contract; data disclosure was not observed | P0 — preserve denial behavior and verify no payload/state disclosure |
| Future-date validation maps to 500 rather than 400 | Reproduced in the full API run | Medium — invalid input is surfaced as a server error | P0 — correct and regression-test validation mapping |
| Illegal status transition maps to 500 rather than 400 | Reproduced; rejected transition left status unchanged in that run | Medium — invalid operation is reported as server error | P0 — correct error mapping and verify unchanged state |
| Dashboard requests repeatedly report a cache miss | Reproduced; totals matched list API data in the observed run | Medium — expected cache path and stale/fresh contract are not demonstrated | P1 — inspect cache behavior and verify hit, flush, bypass, and freshness |
| WebSocket accepts a token from a query parameter | Source-code observation; token exposure/exploitation not tested | Potentially high — URLs may be recorded in browser or infrastructure logs | P1 investigation — confirm intended policy; do not describe as an exploited vulnerability |
| Broad exception handling may mask user-provisioning failures | Source-code observation; not reproduced live | Medium — backend failures may be mistaken for a missing user | P1 — distinguish not-found from other service failures |

## 6. Test Automation Strategy

### Framework and organization

The framework is JavaScript with Playwright Test. It has API and UI specifications, shared role fixtures, API helpers, page objects, test-data helpers, selectors, and artifact support. Current discovery reports 38 tests in four spec files: 14 API tests, 6 authentication UI tests, 6 admin/realtime UI tests, and 12 claim-workflow UI tests.

### Automation conventions

- Keep tests isolated and behavior-focused; use descriptive names and explicit expected outcomes.
- Keep secrets out of source control. Read role credentials from a local `.env` file using the documented variable names.
- Use a second claimant account for cross-claimant authorization tests.
- Use explicit waits/assertions rather than arbitrary sleeps where possible.
- Do not silently convert service errors into successful outcomes.
- Keep Playwright diagnostic output separate from the categorized evidence folders.

### Prioritized automated test inventory

| Priority | Test group | Required cases |
|---|---|---|
| P0 | Authentication and route protection | Valid claimant/admin login; invalid login rejection; logout invalidates cookies and protected API access; refresh endpoint behavior; claimant blocked from admin route and admin-only APIs; admin can access dashboard and list users. |
| P0 | Claim lifecycle and ownership | Submit valid claim; reject amount <= 0 and > 1,000,000; reject future incident date; reject descriptions/locations below and above limits; claimant can access own claims; claimant B cannot fetch claimant A’s claim. |
| P0 | Admin status transitions | Allow valid transitions; reject illegal transitions including rejected -> approved; verify response and unchanged persisted status when rejected. |
| P1 | Dashboard aggregation/cache | Compare totals with available source APIs; verify cache hit, bypass-cache, flush, and stale-versus-fresh behavior. |
| P1 | Realtime | Verify status-change event, reconnect recovery, and missing/invalid-token handshake rejection. |

Some of these behaviors exist in the suite but currently fail or have stated limitations. Coverage is not equivalent to a passing result. See Section 9 and the linked assessment evidence.

### Current execution configuration

One Chromium project, one worker, serial execution, 60-second test timeout, 12-second assertion timeout, zero retries, video and failure screenshots enabled. The base URL is configurable by `APP_URL`. Playwright reports use list and HTML reporters plus the project artifact reporter.

### Evidence layout

- `test-results/Logs/<test-case-name>/`: test log and result summary.
- `test-results/Screenshots/<test-case-name>/`: captured screenshots.
- `test-results/Videos/<test-case-name>/`: captured video when available.
- `playwright-output/`: Playwright-generated diagnostics.
- `playwright-report/`: HTML report.

Each test’s categorized artifact directory is recreated when that test starts. The full test run must be retained alongside its date, environment, and run command when used as assessment evidence.

## 7. Test Environments and Test Data

### Observed local comparison environment

| Component | Observed URL |
|---|---|
| Demo App UI | `http://localhost:3101` |
| BFF | `http://localhost:8190` |
| Claims Service | `http://localhost:8181` |

The framework’s configuration defaults differ (`APP_URL` defaults to port 3001, `BFF_URL` to 8090, and `CLAIMS_URL` to 8080). Set local environment values to the actual running stack before execution; do not assume the default ports match the comparison environment. Environment availability beyond the local stack is to be confirmed.

### Test data and access

- Configure `ADMIN_EMAIL` / `ADMIN_PASSWORD`, `CLAIMANT_EMAIL` / `CLAIMANT_PASSWORD`, and `CLAIMANT_B_EMAIL` / `CLAIMANT_B_PASSWORD` in an ignored local `.env` file.
- Use only approved non-production test accounts and data. The assessment records do not reproduce the credentials.
- Claimant B is necessary for the independent ownership check.
- Tests that create claims or change statuses may alter local test data. Record cleanup expectations and use an isolated test dataset where available.
- Do not place credentials, tokens, or sensitive screenshots in tracked documents or public reports.

### Entry conditions

- UI, BFF, Claims Service, and required dependencies are running and reachable.
- `.env` contains valid role-specific credentials, including claimant B for ownership tests.
- The intended environment and test-data cleanup approach are confirmed.
- The test build/version and start time are recorded.

## 8. Roles and Responsibilities

| Role | Responsibility | Assignment |
|---|---|---|
| QA / automation owner | Maintain test scenarios, execute suites, preserve evidence, report failures and limitations | To be confirmed |
| Application developers | Investigate and correct application defects; provide build and environment information | To be confirmed |
| Environment / platform owner | Maintain service availability, test data, and dependency configuration | To be confirmed |
| Product / business owner | Confirm claim rules, expected API contracts, transition rules, and release priorities | To be confirmed |
| Reviewer / approver | Review evidence and make release decision | To be confirmed |

No named reviewer, approver, or release owner was established in the reviewed project materials.

## 9. Defect Management

### Recording and triage

For each failure, record a concise title, environment/build, date, exact steps and test identity, expected versus actual result, response status/body where safe, severity, reproducibility, and links/paths to relevant artifacts. Separate:

1. Reproduced live defects.
2. Source-review risks not reproduced as live failures.
3. Test-framework or environment issues.

Do not infer data exposure from an authorization error-mapping defect unless a response actually discloses protected data. Keep credentials and tokens out of logs and defect evidence.

### Current defect summary

| Finding | Severity | Evidence and rationale | Current status |
|---|---|---|---|
| Logout does not invalidate observed session | High | Cookies remained after logout; protected `/api/claims` returned 200 | Reproduced in full run; root cause not confirmed |
| Non-owner claim lookup returns 500 instead of 403 | Medium | Separate claimant B received 500 for claimant A’s claim; no claim payload returned | Reproduced in targeted 2026-12-01 run |
| Future-date validation returns 500 instead of 400 | Medium | Invalid future-date submission returned 500; API contract expects 400 | Reproduced in full run |
| Illegal transition returns 500 instead of 400 | Medium | `REJECTED -> APPROVED` returned 500; state remained rejected in observed run | Reproduced in full run |
| Dashboard cache does not report expected hit | Medium | Repeated normal requests reported `cacheHit: false`; totals matched list APIs | Reproduced; precise cache failure cause unconfirmed |
| WebSocket query-string token fallback | High code-level risk, not reproduced | Source accepts query-string token fallback; no valid-token leakage/exploitation was tested | Investigation item, not an observed exploit |

The latest complete run on 30 November 2026 was 33 passed / 5 failed (38 total), with retries disabled. The failures were logout/session invalidation, future-date validation, non-owner access, illegal transition, and dashboard cache hit/stale assertions. The targeted ownership rerun on 1 December also failed with 500 instead of 403. The full suite has not been rerun after that update.

Detailed evidence and source observations are maintained in `assessment-overview.md`, `assessment-defect-log.md`, `assessment-test-strategy.md`, and `Playwright-Test-Case-Inventory.txt` in the project `docs` folder.

## 10. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| A local test result is mistaken for production or release evidence | Label environment, run date, and build; state that observed results apply only to the local comparison stack. |
| Authorization failures are treated as proof of data exposure | Assert response status and body; report only observed disclosure, and keep the cross-claimant regression test. |
| A passing UI route guard is mistaken for backend authorization | Test protected APIs with the wrong role; treat frontend middleware as a UX guard only. |
| Cache results are compared across changing test data or timing | Capture baseline, mutate one controlled record, compare normal and bypass responses, flush deliberately, and record timestamps/counts. |
| Token/cookie values leak into artifacts | Keep secrets in ignored `.env`; redact sensitive values and review evidence before sharing. |
| Service unavailability is reported as an application defect | Record service health and distinguish environment failures from repeatable product behavior. |
| Current suite misses natural refresh expiry, admin users UI, or database-direct validation | Document the gaps and add dedicated tests only after test environment and requirements are confirmed. |
| Query-token source finding is overstated | Keep it labeled as a code-review concern; validate policy and handling without claiming exploitation. |

## 11. Metrics and Reporting

### Metrics to report per run

- Discovered, executed, passed, failed, skipped, and blocked test counts.
- Pass rate with numerator and denominator; distinguish complete-suite results from targeted runs.
- Failures by priority, area, severity, and category (product, test, environment).
- Open high/medium defects and regression status.
- Run date, environment, application build/commit if available, command, and whether retries were enabled.
- Artifact/report paths and any tests that were not run.

### Current baseline

The latest complete live suite is 33/38 passed and 5/38 failed on 30 November 2026 (about 86.8% passed in that specific run). This is a historical run result, not a current green status. The 1 December API-12 targeted rerun also failed. A separate single read-only API test passed while checking the artifact-layout change; it is not a full-suite result.

### Reporting cadence and destination

Report after each targeted investigation and after each full regression run. The formal defect tracker, dashboard, CI reporting destination, and stakeholder distribution are to be confirmed; the reviewed evidence is maintained in the project documentation and generated Playwright reports.

## 12. Release Criteria

The following are proposed gates and require product/release-owner approval:

- All agreed P0 tests pass on the approved release candidate and target environment.
- No open Critical or High defects; any exception has explicit, recorded business approval.
- Authorization tests confirm both denial and absence of protected-data disclosure for wrong-role and cross-claimant requests.
- Claim validation and illegal-transition failures return the agreed client error contracts and do not mutate data.
- Dashboard totals and the agreed cache hit/flush/bypass/freshness behavior are demonstrated.
- Required realtime event and handshake checks pass.
- Test run evidence, known limitations, open defects, and environment/build identity are reviewed.
- Product and release approvers provide recorded sign-off.

**Current assessment does not meet the proposed release gate:** the latest full run has five failures, and the targeted claimant-to-claimant case remains failing. No production/UAT run, approved release candidate, CI gate, or formal approver sign-off has been evidenced.

## 13. Tools

| Tool | Purpose / observed use |
|---|---|
| JavaScript / Node.js | Test framework and helpers |
| Playwright Test (`@playwright/test`, manifest range `^1.49.1`) | Browser, API, assertions, list and HTML reporting |
| Chromium / Desktop Chrome profile | Configured browser project |
| dotenv | Local environment configuration |
| Project artifact reporter | Per-test logs, result summaries, screenshots, and videos |
| Playwright output/report folders | Diagnostics and HTML report |
| Markdown assessment records | Evidence, test inventory, strategy, and defect log |
| CI provider / defect tracker | Not evidenced; to be confirmed |

## Appendix A. Test Priority and Next 2–3 Hours

| Time | Activity | Exit evidence |
|---|---|---|
| 0–20 min | Confirm service health, build/version, local ports, credentials, data isolation, and preserve the current artifacts. Run the focused logout and claimant-A/claimant-B tests. | Reproducible baseline with command, environment, responses, and artifacts. |
| 20–50 min | Inspect logout request/response and CSRF handling; verify both cookies and protected API behavior after logout. | Root cause evidence or a narrowed investigation note; no assumption based solely on the redirect. |
| 50–90 min | Trace BFF/Claims Service mapping for future-date validation, cross-claimant denial, and illegal transitions. | Exact downstream and BFF responses; state-integrity checks. |
| 90–120 min | Recheck dashboard normal repeat, cache flush, bypass, and post-update behavior against list API totals. | Timestamped request/response comparison; cache root cause only if directly evidenced. |
| 120–150 min | Fix/verify the highest-priority confirmed behavior with the application owners; rerun focused regressions. | Focused passing results and updated defect evidence, or explicit unresolved blocker. |
| 150–180 min | Run relevant suites and then the full suite; update report and release status. | Full results with counts and known failures; do not call the suite green if any required assertion fails. |

### Useful execution commands

Run from the Playwright framework directory after setting the local `.env` values:

```powershell
npx.cmd playwright test tests/api
npx.cmd playwright test tests/ui
npx.cmd playwright test
npx.cmd playwright test --list
```

### Evidence references

- `assessment-overview.md` — architecture summary, observed behavior, risk overview, and run results.
- `assessment-defect-log.md` — defect evidence, severity, and code-review risks.
- `assessment-test-strategy.md` — source-review notes, prioritization, and next-step investigation.
- `Playwright-Test-Case-Inventory.txt` — test actions, expected results, and observed outcomes.
- `Playwright-Test-Strategy.txt` — per-scenario automation rationale.
