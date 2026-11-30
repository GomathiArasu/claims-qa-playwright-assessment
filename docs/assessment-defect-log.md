# Assessment Defect Log

## Scope
This log separates reproducible live defects from code-review risks. Live findings below were observed against the local comparison stack (UI `http://localhost:3101`, BFF `http://localhost:8190`, Claims Service `http://localhost:8181`). Code-review risks are labeled as such and are not represented as exploited vulnerabilities.

## Summary
Live tests reproduced logout/session invalidation, downstream error-mapping, and dashboard cache behavior failures. Source review also identified concerns that are not established as live defects. The current framework discovers 38 tests. The latest full run on 2026-11-30 completed with 33 passed and 5 failed: API 10/14, auth 5/6, admin/dashboard/realtime UI 6/6, and claim workflow UI 12/12. The Playwright config has retries disabled; this result was not after a retry.

The five current failures are future-date validation, non-owner claim fetch, illegal status transition, dashboard cache-hit/stale assertions, and logout/session invalidation. Detailed assertions and observed responses are in [Playwright-Test-Case-Inventory.txt](./Playwright-Test-Case-Inventory.txt).

## Code-review risk 1 — High: WebSocket accepts JWT from URL query parameter
- Severity: High (code-level concern; not live-exploited)
- Files involved:
  - [WebSocketAuthInterceptor.java](../../bff-service/src/main/java/com/example/demo/adapter/in/websocket/WebSocketAuthInterceptor.java)
- Rationale
  The interceptor attempts to read the token from cookies first but then falls back to a query string parameter:
  - `extractTokenFromCookies(request)`
  - `queryParams.getFirst("token")`
  This means a valid JWT can be supplied via the URL instead of a cookie.
- Why it matters
  URLs may be stored in browser history and infrastructure logs. Using a JWT in a URL creates a token exposure risk. The live handshake tests confirmed missing and invalid tokens are rejected, but did not test a valid query token for leakage or exploitation.
- Evidence
  The code explicitly contains the fallback:
  - check cookie token
  - if absent, read query parameter `token`
- Recommended action
  Remove the query-string token fallback entirely and require cookie-based auth only for WebSocket handshake.

## Code-review risk 2 — High: Broad exception handling in login auto-provisioning can mask real failures
- Severity: High (potential reliability impact; not reproduced live)
- Files involved:
  - [LoginUseCaseImpl.java](../../bff-service/src/main/java/com/example/demo/application/auth/LoginUseCaseImpl.java)
  - [ClaimsServiceAdapter.java](../../bff-service/src/main/java/com/example/demo/adapter/out/claimsservice/ClaimsServiceAdapter.java)
- Rationale
  The login flow does the following:
  - try to fetch the user by `userId`
  - catch `IllegalStateException`
  - assume the user is missing and auto-provision a new user
  However, `ClaimsServiceAdapter.getUser()` throws `IllegalStateException` for more than just a not-found condition. The method also throws `IllegalStateException` on other failures, which means a genuine backend failure can be mistaken for a missing user.
- Why it matters
  This hides real service problems behind a misleading recovery path and can create inconsistent user state or obscure diagnosis.
- Evidence
  The code path is clear in both files.
- Recommended action
  Differentiate between `user not found` and other exception types. Handle the not-found case explicitly and fail fast for backend/service issues.

## Code-review risk 3 — Medium: Admin flow relies on service-account token behavior
- Severity: Medium (not reproduced as a live failure)
- Files involved:
  - [ServiceAccountTokenProviderImpl.java](../../bff-service/src/main/java/com/example/demo/adapter/out/keycloak/ServiceAccountTokenProviderImpl.java)
  - [ClaimsServiceAdapter.java](../../bff-service/src/main/java/com/example/demo/adapter/out/claimsservice/ClaimsServiceAdapter.java)
- Rationale
  Service-account token acquisition is a critical dependency for admin calls and user creation flows. The token is cached and refreshed based on expiry, but any failure in that path can break admin features.
- Why it matters
  Admin operations and user provisioning depend on this central integration. When it breaks, the app may fail in ways that are not obvious from the user-facing error or test result.
- Evidence
  The service-account token provider and adapter are central to admin flows.
- Recommended action
  Add explicit health-check and failure-mode tests for service-account token acquisition and refresh behavior.

## Code observation 4 — Not a defect by itself: frontend middleware is not a security control
- Severity: Informational
- Files involved:
  - [middleware.ts](../../demo-app-ui/middleware.ts)
- Rationale
  The file explicitly documents that this middleware only checks cookie existence and is not a security control. It is useful UX logic, but it should not be treated as a real guard.
- Why it matters
  This is an intentional UX guard limitation, not a vulnerability by itself. Backend authorization remains necessary and the live claimant route-denial check passed.
- Evidence
  The code comment states the exact limitation: “This prevents flash of unauthenticated content but is NOT a security control.”
- Recommended action
  Leave this in place for UX, but make sure actual enforcement remains in the backend and not in the middleware alone.

## Defect 5 — Low: Cookies are configured with secure(false)
- Severity: Low
- Files involved:
  - [AuthController.java](../../bff-service/src/main/java/com/example/demo/adapter/in/web/AuthController.java)
  - [SecurityConfig.java](../../bff-service/src/main/java/com/example/demo/config/SecurityConfig.java)
- Rationale
  Cookies are set with `.secure(false)`.
- Why it matters
  This is acceptable for local HTTP-only development, but in production over HTTPS it is less secure and should be enabled when the environment supports it.
- Evidence
  The cookie configuration is explicit in the code.
- Recommended action
  Use secure cookies in non-local environments and keep HTTP-only local testing separate from production configuration.

## Defect 6 — Medium: Future-date validation exception becomes HTTP 500
- Severity: Medium
- Files involved:
  - [ClaimsServiceAdapter.java](../../bff-service/src/main/java/com/example/demo/adapter/out/claimsservice/ClaimsServiceAdapter.java)
  - [ClaimExceptionHandler.java](../../claims-service/src/main/java/com/example/demo/adapter/in/web/ClaimExceptionHandler.java)
- Rationale
  An authenticated claimant submitted a claim with a future incident date through `/api/claims`. The live response was `500`, while the API contract and Claims Service validation mapping specify `400`.
- Why it matters
  Invalid business input is surfaced as an internal server error, breaking the API contract and obscuring the validation cause.
- Evidence
  The latest complete Playwright API run reproduced `POST /api/claims` with a future incident date returning status `500`; test expectation is exactly `400`. Other tested validation boundaries (amount, description, and location) returned `400`.
- Recommended action
  Preserve the downstream validation status when the BFF maps Claims Service exceptions; keep authentication failures as distinct `401/403` responses.

## Historical automation issue — Duplicate “Submit Claim” labels caused an unscoped locator ambiguity
- Status: Historical automation issue; no current severity assigned
- Files involved:
  - [app-header.tsx](../../demo-app-ui/src/components/layout/app-header.tsx)
  - [wizard-step-3.tsx](../../demo-app-ui/src/features/claims/components/wizard-step-3.tsx)
  Earlier test execution found that a generic role/name locator matched the header action and wizard submit action. The current page object uses a claims-specific `submitClaimButton` locator, and the latest claim-workflow tests passed. This is not a current failing Playwright case. The similar labels may still exist in the UI; the latest test run does not establish whether they confuse users.
- Recommended action
  Keep the scoped locator. Reopen this as a user-facing defect only if usability review or a new live test reproduces confusion; do not report the old strict-mode failure as a current suite failure.

## Defect 8 — High: UI logout redirects without invalidating the session
- Severity: High
- Files involved:
  - [app-header.tsx](../../demo-app-ui/src/components/layout/app-header.tsx)
  - [AuthController.java](../../bff-service/src/main/java/com/example/demo/adapter/in/web/AuthController.java)
- Rationale
  The logout UI redirects to `/login`, but the authenticated browser still has both `access_token` and `refresh_token` cookies, and can continue calling protected APIs.
- Evidence
  The live Playwright logout test found both cookies after logout and `/api/claims` returned `200` rather than `401`. The UI handler uses a raw fetch without the CSRF middleware used by the generated API client. This is a source-level lead to investigate, not a confirmed root cause; inspect the logout request and response before attributing the live failure.
- Recommended action
  Inspect the logout request and response, including CSRF handling. If the missing header is confirmed as the cause, send it; ensure logout invalidates/clears both cookies. Keep the test assertions for cookie state and protected endpoint access.

## Defect 9 — Medium: BFF maps non-owner claim denial to HTTP 500
- Severity: Medium
- Files involved:
  - [ClaimsServiceAdapter.java](../../bff-service/src/main/java/com/example/demo/adapter/out/claimsservice/ClaimsServiceAdapter.java)
  - [bff-api.yml](../../bff-service/src/main/resources/openapi/bff-api.yml)
- Rationale
  The Claims Service rejects a non-owner claim lookup with `403`, but the BFF adapter wraps the downstream error as an `IllegalStateException`, which is exposed as `500`.
- Evidence
  The live API test, using an admin identity to request a claimant-owned claim via `/api/claims/{claimId}`, received `500` instead of the contract's `403`. This test identifies the BFF error mapping but does not satisfy the separate two-claimant scenario; the fixtures currently provide only one claimant identity.
- Recommended action
  Preserve downstream authorization status as `403`; add a dedicated two-claimant test when a second claimant fixture is available.

## Defect 10 — Medium: Illegal status transition becomes HTTP 500
- Severity: Medium
- Files involved:
  - [ClaimExceptionHandler.java](../../claims-service/src/main/java/com/example/demo/adapter/in/web/ClaimExceptionHandler.java)
  - [AdminController.java](../../bff-service/src/main/java/com/example/demo/adapter/in/web/AdminController.java)
- Rationale
  The BFF maps downstream `400` errors to `400`, but the Claims Service does not map the illegal-transition exception to a client error. Therefore, an invalid state change escapes as `500`.
- Evidence
  The allowed `SUBMITTED -> REJECTED` transition returned `200`. The subsequent illegal `REJECTED -> APPROVED` request returned `500`, although the BFF contract specifies `400`.
- Recommended action
  Add an explicit Claims Service exception mapping for invalid transitions and verify the persisted status remains `REJECTED` after the rejected request.

## Defect 11 — Medium: Dashboard stats cache repeatedly misses
- Severity: Medium
- Files involved:
  - [DashboardStatsCache.java](../../claims-service/src/main/java/com/example/demo/adapter/out/cache/DashboardStatsCache.java)
- Rationale
  Dashboard totals are returned, but repeated requests do not use the expected cached value. The cache adapter treats Redis runtime read exceptions as misses. The exact cause of the current miss has not been confirmed.
- Evidence
  The latest focused run returned `cacheHit: false` for repeat and post-update normal requests. After the test changed its claim status, the normal request returned updated counts instead of the expected cached snapshot; the bypass request returned fresh data. Totals matched the users and claims list APIs. A previous log review reported a Redis deserialization mismatch (`LinkedHashMap` vs `DashboardStats`); that specific cause was not reverified in the latest run and remains a lead, not a confirmed current root cause.
- Recommended action
  Align Redis serialization/deserialization with the cached DTO type, and surface or monitor cache read failures rather than silently treating every runtime deserialization error as a normal miss.

## Live observed behavior
### Validated in the live app
- Unauthenticated `/claims` access redirects to `/login`; claimant and admin login succeed.
- Claimant access to the admin dashboard is denied.
- Refresh returns `204` and renews auth cookies.
- Valid admin status update, WebSocket status event, reconnect, and missing/invalid-token rejection pass.
- Logout leaves both auth cookies and a protected API request returns `200`.
- Future-date validation returns `500` instead of `400`.
- A non-owner claim lookup returns `500` instead of `403`.
- An illegal `REJECTED -> APPROVED` transition returns `500` instead of `400`.
- Repeated dashboard stats requests return `cacheHit: false`.
- After a status change, the normal dashboard request returned current counts (not a stale cached snapshot); bypass also returned current counts.
- A prior live UI run reproduced a strict-mode ambiguity with duplicate `Submit Claim` controls.
- The latest full Playwright run discovered 38 tests: 33 passed and 5 failed, with no retry. The old strict-mode ambiguity is not among the current failures.

## Overall assessment
The highest-priority live findings are logout not invalidating the observed session and the three error-mapping failures; dashboard cache misses are also reproduced. The WebSocket query-token fallback is a code-review concern, not a proven exploit. The current 38-test Playwright suite has five failing cases, so the assessment is not green.
