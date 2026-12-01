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
│     ├─ artifactPaths.js
│     ├─ artifactReporter.js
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
├─ test-results/            # categorized per-test evidence (kept in Git)
│  ├─ Logs/<test-case-name>/
│  │  ├─ test.log
│  │  └─ result.json
│  ├─ Screenshots/<test-case-name>/
│  └─ Videos/<test-case-name>/
├─ playwright-output/
│  └─ <Playwright-generated-test-output-folder>/
│     └─ trace.zip and Playwright diagnostics
├─ playwright-report/        # generated HTML report
└─ docs/
   ├─ Framework-Architecture.md
   ├─ Framework-Architecture.docx
   ├─ Defect-Log-Standardized.md
   ├─ Defect-Log-Standardized.docx
   ├─ Client-Presentation-Guide.txt
   ├─ AI-Prompt-Journal.md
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
- admin user listing, claimant-A/claimant-B claim ownership, and allowed/illegal status transitions
- dashboard totals, cache flush/hit, bypass-cache, and stale/fresh comparisons

The suite currently discovers 38 tests in four spec files: 14 API tests and 24 UI tests. The retained full-suite artifacts from 2026-12-01 show 33 passed and 5 failed with retries disabled; the earlier 2026-11-30 run also recorded 33 passed and 5 failed. The cross-claimant case returned HTTP 500 instead of the expected 403. See the [assessment overview](./docs/assessment-overview.md), [standardized live defect log](./docs/Defect-Log-Standardized.md), and [assessment defect log](./docs/assessment-defect-log.md).

The 38-test count refers only to this Playwright suite; it does not include tests from other project packages.

## Execution commands

From the project folder:

```powershell
cd "C:\Users\aspir\Documents\tech-assess-qa\tech-assess-qa\demo-app\code\playwright-qa-framework"

# Create .env from the safe template and set valid local test credentials before running tests.
# API-12 also requires a second claimant in CLAIMANT_B_EMAIL / CLAIMANT_B_PASSWORD.
Copy-Item .env.example .env

# run all UI tests
npx.cmd playwright test tests/ui

# run all API tests
npx.cmd playwright test tests/api

# run all tests
npx.cmd playwright test

# headed mode
npx.cmd playwright test tests/ui --headed
```

Default execution is headless. Use `--headed` to open the browser visually.

## Artifact output structure

Each test creates a folder named from its full test title under each of `test-results/Logs/`, `test-results/Screenshots/`, and `test-results/Videos/`. Existing folders for that test are deleted and recreated when the test starts. The output contains:

- `test-results/Logs/<test-case-name>/test.log` — browser console messages, page errors, failed requests, and artifact-capture notes
- `test-results/Logs/<test-case-name>/result.json` — test identity, status, duration, errors, and artifact references
- `test-results/Screenshots/<test-case-name>/` — final, explicitly captured workflow, and Playwright failure screenshots
- `test-results/Videos/<test-case-name>/video.webm` — recorded test video when available

Playwright trace and other diagnostic output remain in Playwright-generated per-test folders under `playwright-output/`. The HTML report is generated separately under `playwright-report/`.

The categorized `test-results/Logs`, `test-results/Screenshots`, and `test-results/Videos` folders are intentionally not ignored so assessment evidence can be committed. `test-results/.last-run.json`, `.env`, `playwright-output/`, and `playwright-report/` remain ignored. Review artifacts for customer data, credentials, or other sensitive information before sharing or committing them.

On Windows, some full test-title artifact paths exceed the default path limit. If Git reports a filename-too-long error, enable long paths for this repository with `git config core.longpaths true`.

## Notes
- The app must be running locally before executing tests.
- The framework is aligned to the assessment priorities: auth, claim validation, admin lifecycle, dashboard/cache behavior, and realtime flows.
- All automation is designed to capture evidence and avoid relying on assumptions from static code alone.
