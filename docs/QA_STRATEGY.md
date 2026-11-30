# QA Strategy

## Objective
The purpose of this QA strategy is to validate the Demo App claims workflow against the business and security requirements observed during live assessment of the application, frontend, BFF, and claims service. The approach emphasizes evidence-driven testing over assumptions, with execution against the running application and artifact capture as configured for each spec.

## Scope
This strategy covers the highest-risk and business-critical flows for the claims platform:

- authentication and route protection
- claimant and admin role behavior
- claim creation and validation rules
- admin decision-making and status transitions
- dashboard aggregation and cache behavior
- realtime update behavior
- API contract validation for claim and dashboard endpoints

## Risk-based prioritization
The assessment identified the following risk areas:

1. Authentication and authorization failures
   - unauthenticated access to protected pages
   - claimant access to admin routes
   - role-based API restrictions

2. Claim validation integrity
   - future incident dates
   - invalid amounts and amounts beyond limits
   - invalid location/description length rules
   - bad or incomplete payloads

3. Admin workflow integrity
   - invalid state transitions
   - incorrect enforcement of business rules
   - status update visibility in UI/API

4. Dashboard correctness and cache behavior
   - stale or inconsistent totals
   - cache flush and bypass flows
   - incorrect values when cache is stale

5. Realtime / WebSocket behavior
   - connection initialization for authenticated users
   - invalid token / handshake rejection scenarios
   - status propagation after state changes

## Test approach

### 1. UI validation
UI tests verify that the user experience and role-based access are correct in the browser. They also validate claim creation, step navigation, validation feedback, and admin actions.

### 2. API validation
API tests verify backend contract behavior independently from the browser layer. These checks confirm whether endpoints return expected status codes, payloads, and role restrictions.

### 3. Live application validation
The framework executes against the actual running app and uses live evidence from the browser and API responses. This reduces false positives from static code assumptions.

### 4. Evidence capture
The Playwright configuration enables screenshots and video, and the shared test fixture creates a per-test folder under `test-results` for every spec. Each folder contains a result summary, test log, screenshots, and trace; Playwright also saves the test video there. The globally configured trace mode remains `off`; the fixture starts and saves a trace for each test. The admin and claim-workflow specs additionally capture labeled screenshots at key steps.

## Test design principles
- Test the real app behavior, not assumptions from source code alone
- Validate both happy-path and rejection paths
- Cover both UI and API layers
- Include role-based checks for claimant versus admin users
- Prefer regression-safe automation for critical workflows
- Preserve per-test evidence and report artifact-capture errors in that test's result summary

## Priority groups

### P0 — must run every cycle
- valid login for claimant
- valid login for admin
- invalid login rejected
- claimant blocked from admin route
- valid claim submission
- invalid claim amount/date/location checks
- admin status update transitions
- dashboard stats endpoint / cache behavior

### P1 — run for each release or wider regression
- description length validation checks
- claimant cannot see other claimant claims
- admin can update claims and state changes reflect in response
- realtime status indicator visible
- websocket handshake rejection for bad token

### P2 — run during deeper regression / exploratory validation
- stale cache vs fresh data behavior
- reconnect handling after websocket interruption
- broader edge-case admin transitions

Priority labels describe risk; they do not mean these scenarios are absent from automation. The current single Playwright run includes the implemented cache and reconnect cases.

## Automation structure
The framework is split into layered concerns:

- UI specs for browser interactions
- API specs for contract validation
- support utilities for users, credentials, and artifact capture
- service/domain helpers to keep data generation and app logic reusable

This keeps the suite maintainable and aligned with the risk-based test priorities.

## Execution model
- Default mode: headless
- Optional mode: headed via Playwright CLI flag
- Current local `APP_URL`: `http://localhost:3101`; `playwright.config.js` falls back to `http://localhost:3001` when `APP_URL` is unset.
- Current project: Chromium, one worker, and `retries: 0`.
- Each test writes its result summary, log, screenshots, and trace into its own Playwright output directory under `test-results`; videos are saved there by Playwright.

## Current implementation snapshot
`npx.cmd playwright test --list` discovers 38 tests in four files. The latest full live run on 2026-11-30 completed with 33 passed and 5 failed:
- API: 10/14 passed.
- Authentication: 5/6 passed.
- Admin/realtime: 6/6 passed.
- Claim workflow UI: 12/12 passed.

The five live failures are future-date validation, non-owner claim fetch, illegal status transition, dashboard cache-hit/stale behavior, and logout/session invalidation. The detailed scenario steps and evidence are in [Playwright-Test-Case-Inventory.txt](./Playwright-Test-Case-Inventory.txt).

Known coverage limits:
- The non-owner check uses an admin identity, not a second claimant.
- Refresh is tested by directly calling the refresh endpoint, not by waiting for token expiry and observing automatic retry.
- Dashboard totals are compared with list API data, not a direct database query.
- The admin users API is tested; the users page UI is not.
- The review-step validation-error test returns a mocked 400 response.

## Expected outcomes
The framework is intended to provide measurable assurance that:
- only valid roles access the correct areas
- claim validation rules are enforced consistently
- admin transitions are controlled by approved rules
- dashboard totals remain accurate with cache logic
- realtime notifications and session behavior function as designed

## Exit criteria
The QA cycle is considered successful when all prioritized P0 and P1 tests pass and no unresolved critical or high-severity defects remain. The current run does not meet this criterion.
