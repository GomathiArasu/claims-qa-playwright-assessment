# Test Strategy

## Scope
This assessment covers the Demo App claims platform end-to-end, including:
- Next.js frontend
- BFF Spring Boot service
- Claims Spring Boot service
- Redis caching
- Kafka/WebSocket event flow

The objective is to identify the highest-risk areas and automate a focused set of tests that provide meaningful confidence without trying to cover the entire application exhaustively.

## Source review summary
The system architecture is as follows:
- Frontend routes are protected by middleware in [demo-app-ui/middleware.ts](../../demo-app-ui/middleware.ts)
- Authentication is handled in the BFF via cookies and JWT processing in [CookieAuthenticationFilter.java](../../bff-service/src/main/java/com/example/demo/config/CookieAuthenticationFilter.java)
- Security configuration and role mapping are in [BFF SecurityConfig.java](../../bff-service/src/main/java/com/example/demo/config/SecurityConfig.java) and [Claims Service SecurityConfig.java](../../claims-service/src/main/java/com/example/demo/config/SecurityConfig.java)
- Claim validation and business logic are in [Claim.java](../../claims-service/src/main/java/com/example/demo/domain/claim/Claim.java)
- Admin access and dashboard data are in [AdminClaimsController.java](../../claims-service/src/main/java/com/example/demo/adapter/in/web/AdminClaimsController.java), [DashboardController.java](../../claims-service/src/main/java/com/example/demo/adapter/in/web/DashboardController.java), and [DashboardStatsCache.java](../../claims-service/src/main/java/com/example/demo/adapter/out/cache/DashboardStatsCache.java)
- Realtime updates are handled by WebSocket and Kafka in [WebSocketAuthInterceptor.java](../../bff-service/src/main/java/com/example/demo/adapter/in/websocket/WebSocketAuthInterceptor.java) and [use-realtime-claim-updates.ts](../../demo-app-ui/src/features/claims/hooks/use-realtime-claim-updates.ts)

The framework implementation was built to follow this architecture and test the same boundaries directly through a live Playwright suite, with UI flows and API contracts validated against the running application.

## Live validation evidence
The live comparison stack used here is UI `http://localhost:3101`, BFF `http://localhost:8190`, and Claims Service `http://localhost:8181`. Playwright authenticates through the configured role fixtures.

The happy-path logins, claimant route guard, token refresh, allowed admin status change, realtime event delivery/reconnect/handshake checks, and dashboard controls were observed working. The live test results also exposed logout leaving auth cookies active, a protected endpoint returning `200` after logout, `500` responses for future-date validation/non-owner access/illegal transition where the API contract calls for `400` or `403`, and dashboard requests that do not report a cache hit.

## Risk-based prioritization

### Highest-risk areas
1. Authentication and authorization boundaries
   - Security-sensitive and easiest place for a defect to become a data exposure
2. Claim lifecycle logic
   - Core business rules and integrity checks
3. Cross-service integration
   - BFF -> claims service and Kafka/WebSocket integration are brittle
4. Dashboard cache behavior
   - Inconsistent cached results can mislead admins

### Lower-priority areas
- Theme toggles and purely cosmetic UI
- Exhaustive parameter variations for non-critical screens
- Broad end-to-end coverage outside the critical flows above

## Test approach
### 1. Browser-level Playwright tests
Use JavaScript Playwright to validate the user-facing system from the browser, especially:
- login/logout
- route access control
- claim creation/validation
- admin claim status updates
- dashboard access and counts
- realtime connection behavior

### 2. Focused test design
Each test should validate a single business behavior and a clear user outcome. Avoid implementation-detail assertions.

### 3. BDD-like naming conventions
Prefer test names that read like specifications, such as:
- should allow an admin user to access the dashboard
- should block a claimant from viewing the admin dashboard
- should reject a claim with a future incident date

## Proposed test suite priority
### P0 (must have)
- Auth and route protection
- Claim lifecycle validation
- Admin status transitions
- Core dashboard aggregation

### P1 (high value)
- Realtime updates
- Cache bypass and flush behavior
- Session refresh behavior

### P2 (nice to have if time remains)
- Broader negative path coverage
- Secondary edge cases and UI polish validation

## Risks identified during code inspection
### 1. WebSocket auth fallback to query parameter token
This was found in [WebSocketAuthInterceptor.java](../../bff-service/src/main/java/com/example/demo/adapter/in/websocket/WebSocketAuthInterceptor.java). It accepts a token from the URL query string if cookie auth is absent. URLs may be recorded by browser history or infrastructure logs, so this is a code-level token exposure concern. The live tests verify missing and invalid tokens are rejected, but do not prove a valid query-token was leaked or exploited.

### 2. Broad exception handling in user auto-provisioning
In [LoginUseCaseImpl.java](../../bff-service/src/main/java/com/example/demo/application/auth/LoginUseCaseImpl.java), a broad IllegalStateException is treated as a missing-user scenario. This may mask downstream service failures and creates logic ambiguity.

### 3. Token / admin service integration dependency
The BFF depends on service-account token acquisition for admin and provisioning flows. This is a central integration point that should be rigorously tested.

## Implemented coverage and latest results
The framework currently discovers 38 tests in four JavaScript spec files:
- API (`claims-api.spec.js`): 14 tests covering claimant/admin APIs, validation boundaries, access control, ownership, status transitions, and dashboard data/cache behavior.
- Authentication (`auth.spec.js`): 6 tests covering both role logins, invalid login, route protection, logout, and refresh.
- Admin/realtime (`admin-flow.spec.js`): 6 tests covering admin updates, dashboard controls, WebSocket status, events, reconnect, and handshake rejection.
- Claim workflow (`claims-workflow.spec.js`): 12 tests covering submission, validation, wizard navigation, review, and server-error presentation.

Latest full live run on 2026-11-30:
- API: 10 passed, 4 failed.
- Authentication: 5 passed, 1 failed.
- Admin/realtime: 6 passed.
- Claim workflow: 12 passed.
- Total: 33 passed, 5 failed out of 38. The Playwright config has `retries: 0`; this result was not after a retry.

The five failures are future-date validation (HTTP 500 instead of contract 400), non-owner fetch (500 instead of 403), illegal status transition (500 instead of 400), dashboard cache-hit/stale assertions, and logout/session invalidation (cookies remain and a protected request returns 200 instead of 401). The illegal transition did not change persisted status in this run.

Coverage limits to retain in test planning:
- The non-owner API test uses the admin fixture, not a second claimant.
- Refresh is tested by directly calling the refresh endpoint; natural token expiry and automatic retry are not simulated.
- Dashboard totals are compared with user/claim list API results, not queried directly from the database.
- The admin users API is tested; the admin users page UI is not.
- The review-step server-error case uses a mocked response.
- The earlier draft's 15 separate JUnit/Vitest methods are not part of this Playwright run; the specifically referenced standalone test files are absent from the current workspace.

For exact actions, expected results, observed responses, and contract references, see [Playwright-Test-Case-Inventory.txt](./Playwright-Test-Case-Inventory.txt). Per-scenario automation rationale is in [Playwright-Test-Strategy.txt](./Playwright-Test-Strategy.txt).

## Recommended next 2–3 hours
1. **0–20 min:** preserve reproducibility and role isolation; capture stack/version and current Playwright artifacts.
2. **20–50 min:** trace logout request/CSRF handling and verify cookies are invalidated server-side and client-side.
3. **50–90 min:** trace BFF downstream exception translation and Claims Service mappings for future-date validation, non-owner access, and illegal transitions.
4. **90–120 min:** investigate Redis serialization and cache fallback; verify flush, repeat-hit, stale, and bypass results against list data.
5. **120–150 min:** provision a second claimant test identity, if supported, then add a claimant-A/claimant-B ownership check.
6. **150–180 min:** after fixes, rerun focused regressions and the full suite; update the evidence log with exact responses. Do not mark the assessment green while these assertions fail.

## Test execution principles
- Prefer user-visible outcomes over internal state checks
- Use deterministic fixtures and clear data setup
- Keep tests small and targeted
- Make failures readable and actionable
- Do not aim for exhaustive coverage of irrelevant flows

## Outcome
This strategy prioritizes the most damaging and brittle areas of the platform. It now has meaningful automation around those paths, while the reproduced failures remain explicit and block a green assessment.
