# Claims QA Playwright Framework

This project is a JavaScript Playwright test framework built to validate the Demo App’s authentication, claims workflow, admin rules, dashboard behavior, and realtime functionality using the live application as the source of truth.

## What is included

- UI automation for claimant/admin authentication and route protection
- Claim creation and validation checks
- Admin status transition validation
- Dashboard stats/cache behavior verification
- Realtime status delivery, reconnect, and WebSocket handshake checks
- API validation, authorization, ownership, transition, and dashboard aggregation/cache checks
- Per-test artifact capture for logs, screenshots, video, and trace
- Default headless execution with a headed override

## Project structure

```text
playwright-qa-framework/
├─ README.md
├─ package.json
├─ package-lock.json
├─ playwright.config.js
├─ .env.example
├─ .gitignore
├─ src/
│  ├─ api/
│  │  ├─ authApi.js
│  │  ├─ claimsApi.js
│  │  └─ adminApi.js
│  ├─ domain/
│  │  └─ claimFactory.js
│  ├─ service/
│  │  ├─ authService.js
│  │  └─ claimService.js
│  └─ infrastructure/
│     ├─ config.js
│     └─ logger.js
├─ tests/
│  ├─ ui/
│  │  ├─ auth.spec.js
│  │  ├─ claims-workflow.spec.js
│  │  └─ admin-flow.spec.js
│  ├─ api/
│  │  └─ claims-api.spec.js
│  └─ support/
│     ├─ fixtures/
│     │  └─ users.js
│     ├─ page-objects/
│     │  ├─ loginPage.js
│     │  ├─ claimsPage.js
│     │  └─ adminDashboardPage.js
│     ├─ apiClient.js
│     ├─ apiTestHelpers.js
│     ├─ claimTestData.js
│     ├─ locatorFactory.js
│     ├─ selectors/
│     │  └─ element-selectors.xml
│     ├─ test.js
│     └─ testArtifacts.js
├─ test-results/
│  └─ <per-test-output-folder>/
│     ├─ result.json
│     ├─ test.log
│     ├─ screenshots/
│     ├─ trace.zip
│     └─ video.webm
├─ playwright-report/        # generated HTML report
└─ docs/
   ├─ ai-working-journal.md
   ├─ assessment-overview.md
   ├─ assessment-test-strategy.md
   ├─ assessment-testcases.md
   ├─ assessment-defect-log.md
   ├─ QA_STRATEGY.md
   ├─ Playwright-Test-Case-Inventory.txt
   └─ Playwright-Test-Strategy.txt
```

## Implemented test coverage

### UI tests
- Auth and route protection
  - admin login success
  - claimant login success
  - invalid login rejected
  - claimant blocked from admin route
  - refresh renews cookies
  - logout cookie/session invalidation
- Claim creation and validation
  - valid claim submission through wizard
  - invalid claim amount/date/location checks
  - description length validation
  - claimant cannot delete claims from list
- Admin workflow
  - submitted claim can move to under review
  - dashboard cache controls remain usable
  - realtime status indicator visible for authenticated users
  - status event delivery, reconnect, and rejected unauthenticated handshakes

### API tests
- claimant can list claims through the API (the test checks for HTTP 200 and an array response; it does not independently verify claim ownership)
- admin dashboard stats endpoint returns data
- exact claim validation boundaries and role authorization
- admin user listing, non-owner claim fetch (using an admin identity), and allowed/illegal status transitions
- dashboard totals, cache flush/hit, bypass-cache, and stale/fresh comparisons

The suite currently discovers 38 tests in four spec files: 14 API tests and 24 UI tests. The latest full live run on 2026-11-30 completed with 33 passed and 5 failed; it was run before the shared artifact-fixture change. Three focused tests passed after that change, but the full suite has not yet been rerun. The detailed results and reproduced issues are documented in [the assessment overview](./docs/assessment-overview.md) and [defect log](./docs/assessment-defect-log.md).

The 38-test count refers only to this Playwright suite; it does not include tests from other project packages.

## Execution commands

From the project folder:

```powershell
cd "C:\Users\aspir\Documents\tech-assess-qa\tech-assess-qa\demo-app\code\playwright-qa-framework"

# Create .env from the safe template and set valid local test credentials before running tests.
Copy-Item .env.example .env

# run all UI tests
npx.cmd playwright test tests/ui --reporter=line

# run all API tests
npx.cmd playwright test tests/api --reporter=line

# run all tests
npx.cmd playwright test --reporter=line

# headed mode
npx.cmd playwright test tests/ui --headed --reporter=line
```

Default execution is headless. Use `--headed` to open the browser visually.

## Artifact output structure

Each test writes evidence into its own Playwright-generated folder under `test-results/`. Folder names include the spec/test title and a unique identifier. Each folder contains:

- `result.json` — test identity, status, duration, errors, and artifact references
- `test.log` — browser console messages, page errors, failed requests, and artifact-capture notes
- `screenshots/` — final screenshot and any explicitly captured workflow steps
- `trace.zip` — trace for the test
- `video.webm` — recorded test video
- Playwright-generated screenshots and error context when applicable

Playwright refreshes `test-results/` for each run, so a filtered run leaves folders only for the tests selected in that run. The HTML report is generated separately under `playwright-report/`.

## Notes
- The app must be running locally before executing tests.
- The framework is aligned to the assessment priorities: auth, claim validation, admin lifecycle, dashboard/cache behavior, and realtime flows.
- All automation is designed to capture evidence and avoid relying on assumptions from static code alone.
