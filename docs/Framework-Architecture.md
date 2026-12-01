# Framework Architecture

## Claims QA Playwright Framework

**Document version:** 1.0  
**Evidence reviewed:** Framework source, package manifest/lockfile, configuration, and existing assessment documents  
**Date:** 1 December 2026  
**Status:** Describes the repository as inspected; items not found are marked explicitly

## 1. Purpose and Scope

This document describes the architecture that exists in the `playwright-qa-framework` project. The framework is a JavaScript Playwright Test suite for browser-based UI, HTTP API, and WebSocket behavior of the Demo Claims application.

The current tests cover authentication and route protection, claim submission and validation, admin status updates, dashboard/cache behavior, and realtime updates. The documented suite discovers 38 tests across API and UI specifications.

The framework uses reusable page objects, shared test-data/helpers, environment configuration, and common artifact handling. These are visible design features that support maintainability and reuse. CI/CD readiness is not established: no pipeline configuration or scheduled run is present in the inspected project.

**Database scope:** The framework does not connect directly to a database. Tests use the browser and application HTTP endpoints; dashboard totals are compared with API list data. Direct database verification is not part of the current framework.

## 2. High-Level Architecture Diagram

```text
Manual command (npm test, npm run test:ui, npm run test:api, or npx Playwright)
                                      |
                                      v
Playwright Test runner (playwright.config.js)
  - testDir: tests/     - Chromium project     - 1 worker     - retries: 0
                                      |
                  +-------------------+-------------------+
                  |                   |                   |
                  v                   v                   v
             UI specs             API specs         Realtime checks
             tests/ui             tests/api         in admin-flow.spec.js
                  |                   |                   |
                  v                   +---- page.request / browser contexts
        Page Objects (POM)                         |
        LoginPage, ClaimsPage,                     |
        AdminDashboardPage                         |
                  |                                |
                  +----------------+---------------+
                                   |
                                   v
                         Playwright browser fixtures
                     page / context / browser (Chromium)
                                   |
                                   v
                   Demo Claims application under test
                    UI routes, /api endpoints, WebSocket
                     (local comparison stack is external)

  Shared automatic test fixture (tests/support/test.js)
      | setup: recreate test artifact folders, attach page listeners,
      |        start a Playwright trace
      | teardown: final screenshot, stop trace, write test.log/result.json
      v
  Artifact reporter + Playwright reporters
      +--> test-results/Logs/<test-case-name>/
      +--> test-results/Screenshots/<test-case-name>/
      +--> test-results/Videos/<test-case-name>/
      +--> playwright-output/       (Playwright diagnostics / trace)
      +--> playwright-report/        (HTML report)

  CI server / scheduler: NOT CONFIGURED OR EVIDENCED
  Direct database connection: NOT PRESENT IN THE TEST FRAMEWORK
```

The application-under-test services are outside the test framework. Assessment records describe the local comparison stack as UI `http://localhost:3101`, BFF `http://localhost:8190`, and Claims Service `http://localhost:8181`. The framework configuration defaults to different ports; see Section 5.

## 3. Tools and Technology Stack

| Tool / technology | Evidence in the project | Use in this framework |
|---|---|---|
| JavaScript ES modules | `package.json` sets `"type": "module"`; source uses `import` / `export` | Test specifications, page objects, fixtures, helpers, and reporter code |
| Node.js | Package scripts invoke Playwright; Playwright 1.64.1 in the lockfile declares Node `>=20` | Runtime for the JavaScript test framework. The project does not declare its own Node engine version. |
| Playwright Test (`@playwright/test`) | `package.json` dependency range `^1.49.1`; lockfile resolves 1.64.1 | Test discovery, assertions, browser fixtures, Chromium execution, API requests, reporters, screenshots, and video |
| Chromium / Desktop Chrome profile | The sole project in `playwright.config.js` is named `chromium` and uses `devices['Desktop Chrome']` | Browser selected for current UI tests; Firefox and WebKit are not configured as projects |
| dotenv | `dotenv` dependency and `dotenv.config()` in config | Reads local environment values such as URLs and role credentials |
| Node `fs` and `path` | Used by support utilities and custom reporter | Creates per-test output folders and writes/copies logs and artifacts |
| XML selector file | `tests/support/selectors/element-selectors.xml` plus `locatorFactory.js` | Stores page/key selectors consumed by page objects |
| npm scripts / npx | Scripts in `package.json` and commands in `README.md` | Starts all tests, UI tests, API tests, list mode, headed mode, and report viewer |

### Not used or not evidenced

The framework manifest does not include Selenium, WebDriver, REST Assured, TestNG, Cucumber, Maven, or Allure. It does not define a standalone database driver. No separate lint/format tool is configured in the inspected `package.json`.

The Playwright package is selected as the single test runner and browser automation library; the same test project exercises browser flows and HTTP/WebSocket behavior. This describes the current implementation, not a comparison or claim that other tools are unsuitable.

## 4. Framework Design and Project Structure

### Design pattern

The current design is a **hybrid UI/API test suite**:

- UI tests use a Page Object Model for login, claim workflows, and the admin dashboard.
- API checks use Playwright request access from the page (`page.request`) and shared request/data helpers.
- Realtime tests observe WebSocket frames/events through Playwright browser events.
- Some validation cases are generated from arrays of input cases.
- Tests use `test.describe` and behavior-oriented `test(...)` names; no Cucumber feature files or BDD step-definition layer are present.

### Main project structure

```text
playwright-qa-framework/
├── package.json                 # scripts and dependencies
├── playwright.config.js         # project, browser, timeouts, outputs, reporters
├── .env.example                 # safe configuration template
├── src/
│   ├── api/                     # BFF request wrapper functions
│   ├── domain/                  # claim data factory
│   ├── infrastructure/          # dotenv-backed config and simple logger
│   └── service/                 # auth and claim service modules
├── tests/
│   ├── api/                     # claims-api.spec.js
│   ├── ui/                      # auth, admin/realtime, claim workflow specs
│   └── support/
│       ├── fixtures/            # role users loaded from config
│       ├── page-objects/        # LoginPage, ClaimsPage, AdminDashboardPage
│       ├── selectors/           # XML page/key selectors
│       ├── test.js              # shared auto fixture
│       ├── testArtifacts.js     # setup/teardown and artifact capture
│       ├── artifactReporter.js  # reporter copies Playwright attachments
│       ├── apiTestHelpers.js    # CSRF and valid-claim helpers
│       └── claimTestData.js     # reusable claim boundaries/statuses
├── test-results/                # categorized test evidence (generated)
├── playwright-output/           # Playwright test output (generated)
└── playwright-report/           # HTML report (generated)
```

`src/api`, `src/service`, `src/domain`, and `tests/support/apiClient.js` exist in the source tree. The inspected test specifications do not import the `src/api` functions, `src/service` modules, or `ApiClient`; current spec API calls use Playwright request APIs and `tests/support/apiTestHelpers.js`. Their presence should not be read as proof that they are part of the active test execution path.

### Naming conventions visible in current code

- Test files end in `.spec.js`; UI and API cases are grouped under `tests/ui` and `tests/api`.
- Test cases use readable behavior statements inside `test(...)`.
- Page object classes use PascalCase; their methods and helper functions use camelCase.
- Selector XML groups keys under page names, for example `login.emailInput`.
- Claim test data and status constants are exported from shared support modules.

These are observed conventions. No separate contribution guide or automated style enforcement was found.

## 5. Key Components

### Browser and driver management

Playwright's built-in `page`, `context`, and `browser` fixtures manage browser lifetimes. The configured browser project is Chromium/Desktop Chrome. Tests that need a separate role/session create another browser context. There is no custom WebDriver/driver factory or Selenium driver management layer.

### Configuration and environment handling

`src/infrastructure/config.js` loads dotenv and exposes:

- `APP_URL` (default `http://localhost:3001`)
- `BFF_URL` (default `http://localhost:8090`)
- `CLAIMS_URL` (default `http://localhost:8080`)
- Admin, claimant, and second-claimant credentials through environment variables

`playwright.config.js` also uses `APP_URL` as `baseURL`. Missing role credentials throw a descriptive error when accessed. `.env.example` contains placeholder credentials; actual local secrets are kept in `.env`, which is ignored by Git.

The comparison stack recorded in the assessment uses ports 3101, 8190, and 8181. Configure environment values for the target stack rather than assuming the defaults match it.

### Test data management

Claim amounts, description/location limits, statuses, and date helpers are in `tests/support/claimTestData.js`. `apiTestHelpers.js` builds valid claim payloads and obtains CSRF headers. Tests also use generated timestamp/date-based claim data and inline invalid-case arrays.

Credentials are not hard-coded in test fixtures; `tests/support/fixtures/users.js` exposes the configured roles. The tests rely on existing local role accounts. The framework does not provide a database seeding/cleanup client.

### Reusable utilities, waits, and assertions

- `apiTestHelpers.js`: CSRF headers and a valid claim payload.
- `claimTestData.js`: shared values and date calculations.
- `locatorFactory.js`: maps page/key selector names to the XML selector file and throws for missing keys.
- Page objects provide reusable navigation, form actions, and assertions.
- Playwright's built-in `expect`, `locator.waitFor`, `waitForURL`, and auto-waiting behavior are used. No separate custom wait library or shared assertion library is present.
- `tests/support/apiClient.js` exists, but it is not imported by the inspected test specifications.

### Logging, reporting, screenshots, video, and traces

- The automatic fixture in `tests/support/test.js` wraps each test with artifact setup and finalization.
- `testArtifacts.js` recreates the current test's folders, logs page console messages, page errors, and failed requests, captures screenshots, writes `result.json`, and starts/stops a context trace.
- `artifactReporter.js` copies Playwright screenshot/video attachments into their category folders and updates the result summary.
- Playwright's list and HTML reporters are configured; HTML output is `playwright-report/`.
- `playwright.config.js` has built-in `trace: 'off'`, but the custom fixture starts a trace itself when built-in tracing is off. Raw test output is directed to `playwright-output/`.
- Screenshots and video are enabled in the Playwright configuration. Key workflow steps also request labeled screenshots.

The categorized `test-results/Logs`, `test-results/Screenshots`, and `test-results/Videos` evidence is intentionally eligible for Git. Transient `.last-run.json`, `.env`, `playwright-output/`, and `playwright-report/` remain ignored. Review/redact evidence before sharing it outside the team.

## 6. Test Execution Flow

1. A user starts tests with an npm script or `npx.cmd playwright test` from the framework directory.
2. Playwright loads `playwright.config.js`; dotenv values are available for the base URL and role configuration.
3. Playwright discovers tests under `tests/` and starts the configured Chromium project using one worker and no retries.
4. The shared `test` wrapper runs the automatic artifact fixture before each test. It prepares the named folders, registers browser event loggers, and starts tracing.
5. The specification runs using page objects, test data/helpers, browser actions, API requests, or WebSocket event listeners as required.
6. During finalization, the fixture captures a final screenshot where possible, saves the trace, logs test status, and writes result metadata.
7. The custom reporter copies screenshot/video attachments to `test-results`; Playwright writes its HTML report and raw outputs to their configured folders.

### Parallel and cross-browser execution

Current configuration is `fullyParallel: false`, `workers: 1`, `retries: 0`, and one project named `chromium`. Parallel safety and cross-browser behavior are not established. The current setup does not run Firefox/WebKit projects or schedule parallel workers.

## 7. CI/CD Integration

No Jenkinsfile, GitHub Actions workflow, Azure/Bitbucket pipeline file, scheduled trigger, CI artifact publisher, or CI report destination was found in the framework root. No CI server is described as configured in the reviewed project documents.

The available execution path is local command-line execution through npm scripts or Playwright. The HTML report is generated locally in `playwright-report/`; categorized logs, screenshots, and videos are generated under `test-results/`; raw Playwright output is under `playwright-output/`. There is no evidence that these are uploaded to a remote server or published by CI.

CI/CD integration, schedule, secrets provisioning, and remote report retention are therefore **not implemented or confirmed by this repository evidence**.

## 8. Coding Standards and Branching

### Conventions visible in source

- Use JavaScript ES modules and the existing project folder split.
- Keep UI actions/assertions in the corresponding page objects when shared by multiple tests.
- Use `test.describe` grouping and descriptive test titles.
- Reuse claim data and environment credentials from support/config modules instead of embedding real secrets.
- Add or update XML selector keys through `locatorFactory.js` and page objects.
- Preserve test artifacts in the configured per-test folders.

These describe current patterns, not enforced lint rules. No formatter/linter configuration or contribution guide was found.

### Branching and code review

The repository contains Git metadata, but the inspected framework files do not document a branching strategy, pull-request process, required reviewers, or merge rules. These practices are **to be confirmed with the repository owner**; no specific branch names or approvals are asserted here.

## 9. Maintenance and Scalability

### Adding a test

- Add an API case to `tests/api/claims-api.spec.js` or a new `*.spec.js` under `tests/api`.
- Add a browser flow under `tests/ui`; reuse an existing page object or add a method to the relevant page object for a reusable interaction.
- Add shared input values/date logic to `claimTestData.js` or `apiTestHelpers.js` where suitable.
- Add a selector to `element-selectors.xml` and consume it by page/key through `locatorFactory.js`.
- Use `test` from `tests/support/test.js` so the auto artifact fixture is applied.

### Flaky-test handling and locator maintenance

Retries are disabled, so failures are not automatically hidden by a retry. The per-test log, result JSON, screenshots, video, and trace provide diagnostic evidence. There is no observed flake quarantine or automatic flake classification system.

Selectors are centralized in XML and resolved by `locatorFactory.js`; changes to the UI should be checked against the associated page object and tests. The selectors currently include XPath expressions, so UI structure changes may require updating those entries.

### Scaling boundaries

The current single-worker configuration avoids unverified parallel interaction with shared test data. Increasing workers or adding browser projects would require configuration changes and validation of session/data isolation; this is not a currently demonstrated capability.

## 10. Risks and Limitations

| Constraint / risk | Evidence-based impact |
|---|---|
| No CI workflow or schedule | Test execution and report publication are not automated or evidenced in this repository. |
| No direct database access | Tests cannot independently verify database state; dashboard totals use API data comparisons. |
| One browser project | Only Chromium/Desktop Chrome is configured; browser compatibility beyond it is untested by this framework. |
| Serial, one-worker execution | Parallel safety and throughput are not measured or established. |
| No retries | Failures are visible and not retried; flaky tests need investigation rather than relying on retry recovery. |
| Test environment defaults differ from the documented live stack | Incorrect `APP_URL`, `BFF_URL`, or `CLAIMS_URL` values can target an unavailable or unintended local service. |
| No project-pinned Node engine | The lockfile's Playwright package requires Node `>=20`, but `package.json` does not declare a project-wide engine constraint. |
| Some helper modules are not used by current specs | `src/api`, `src/service`, `src/domain`, and `tests/support/apiClient.js` should not be assumed to be active test abstractions; confirm intended ownership before expanding them. |
| No lint/format or branch/review policy found | Code style and governance are not automatically enforced by evidence in the current repository. |
| Full-suite evidence predates the shared artifact fixture | Existing assessment records report 33 passed / 5 failed of 38 on 30 November 2026; the full suite was not rerun after the fixture change. A targeted claimant-A/claimant-B rerun on 1 December returned HTTP 500 rather than 403. Do not treat this as a current green baseline. |

## Evidence References

- [Project README](../README.md) — folder structure, coverage, commands, and artifacts.
- [Playwright configuration](../playwright.config.js) — browser project, timeouts, workers, retries, reporters, and output paths.
- [Package manifest](../package.json) and lockfile — scripts and dependencies.
- [Environment template](../.env.example) — configurable URLs and credential variable names; contains placeholders only.
- [Test support](../tests/support/) — fixtures, page objects, selectors, helper utilities, and artifact lifecycle.
- [Assessment overview](./assessment-overview.md) — tested application architecture, local stack, results, and limitations.
- [Assessment defect log](./assessment-defect-log.md) — live findings and code-review concerns, kept distinct.
