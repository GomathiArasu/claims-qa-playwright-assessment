# AI Prompt Journal — Claims QA Assessment

## What this journal records

This is a human-readable record of the main prompts used to guide the claims application assessment, Playwright framework, and supporting documents.

The wording below is cleaned up and grouped from the recorded user requests, examples, and current project deliverables. It is not presented as a word-for-word transcript. The journal covers the prompts related to the deliverables, not every troubleshooting or explanatory exchange. Credentials are intentionally omitted; prompts should refer to credentials supplied securely for the local test environment.

## Prompt sequence

### 1. Understand the source before testing

> As a senior QA automation engineer, please read the source for the demo app, BFF service, and claims service before writing tests. Trace how the main browser requests move through the services. Identify the important business rules and integration points, and show which files or code paths support your findings. Separate facts from questions that need live verification. Please do not guess or start changing the code yet.

### 2. Verify the running app with the browser session

> Use the current Playwright MCP browser session in Chrome to open the local application URL I provide. Check what is actually running and verify the login page, claimant and admin flows, and route protection using the approved test accounts. Record what you observe, including the URL and outcome. If the app is unavailable or the URL changes, tell me rather than assuming it is the same environment. Do not put credentials in the report.

The recorded requests referred to `http://localhost:3001/claims` and, later, `http://localhost:3101/login`. Treat these as URLs supplied at different points in the work; confirm the target for each run instead of assuming they are interchangeable.

### 3. Assess risks and set the test strategy

> Based on the source review and live evidence, identify the highest-risk areas in the claims application and explain why they matter. Cover authentication and authorization, claim validation and ownership, admin status transitions, dashboard totals and cache behavior, and realtime updates where supported by the code. State what should be tested first, what can wait, and what is deliberately out of scope. Do not present an unverified concern as a reproduced defect.

### 4. Turn the requirements into test scenarios

> Using the agreed requirements, make a concise list of distinct UI and API test scenarios. Include claimant and admin access, valid and invalid login, logout and refresh, claim submission boundaries, claimant ownership, permitted and illegal status changes, dashboard/cache behavior, and WebSocket authentication and reconnect behavior. For each scenario, give the role, setup, action, and observable expected result. Avoid duplicate cases and mark anything that the current app or framework cannot verify.

### 5. Reduce duplication without losing important coverage

> The scenario list feels large. Can related inputs be covered with data-driven cases or a smaller number of tests while still checking every required behavior? Keep cases independently diagnosable, and do not combine unrelated security or business rules just to reduce the test count.

### 6. Build the Playwright framework

> Create or update a JavaScript Playwright framework for the selected scenarios. Follow the existing project structure and use reusable page objects for UI flows, shared fixtures and test data, and helpers for repeated API setup. Keep configuration and credentials environment-driven. Make the code readable and avoid repeating the same interaction logic. Use the actual installed tools and patterns in this repository; do not claim that a component is used unless the tests import or execute it.

### 7. Implement UI and API checks against the observed contract

> Implement the selected tests for both the browser experience and the relevant HTTP APIs. Use separate claimant sessions when checking cross-claimant access. Assert the requirement’s expected behavior, then compare it with the actual response. If the application returns a different status or result, preserve the mismatch as evidence and report it; do not silently change the expected result just to make the test pass.

### 8. Run tests and report evidence accurately

> Run the relevant Playwright tests against the configured local app. For each failure, include the test name, request or UI action, actual status/result, expected result, and available artifact path. Distinguish a current run from an earlier run and from source-code observations. Do not call the suite green if any required assertion failed, and do not claim a test ran if only discovery or code inspection was done.

### 9. Organize per-test evidence

> Store each test’s logs, screenshots, and video in separate category folders under `test-results`, with a folder for that test inside each category. Before a test creates its own outputs, remove only that test’s previous category folders and recreate them. Keep unrelated test evidence and Playwright diagnostics safe. Verify the actual generated paths after running tests.

### 10. Prepare the formal assessment documents

> Create a formal assessment using the evidence already gathered. Include a risk matrix, test strategy, prioritized test cases, defect log with severity and rationale, and a practical next-testing order. Match the requested template where one was supplied. For each defect, distinguish observed behavior from expected behavior and include exact reproduction details only when supported by the test or live evidence.

### 11. Describe the framework architecture and presentation

> Document the framework that exists in this repository: its scope, diagram, tools, design, folders, key components, execution flow, reporting, and limitations. Verify claims against source files and configuration. If CI, direct database access, parallel execution, or a tool is not present, say it is not configured or not evidenced. Also prepare a plain-language presentation guide that explains where to start, how to run the tests, how the framework is organized, and why the test strategy focuses on these risks.

### 12. Record defects without inventing details

> Use the requested defect template for issues confirmed by live testing or clearly identified during source review. Include the environment, role, exact steps and inputs, expected and actual results, repeatability, and evidence references when available. Keep code-review concerns separate from reproduced defects. Do not invent build numbers, assignees, dates, attachments, or reproduction counts.

### 13. Make generated evidence eligible for Git

> Update Git ignore rules so the categorized per-test Logs, Screenshots, and Videos can be committed, while keeping `.env`, Playwright traces, transient run state, and HTML reports ignored. Update related documentation and verify the behavior with Git ignore checks and a staging dry-run. Do not stage unrelated work or commit or push without clear authorization.

## Evidence and limits

- The project README and assessment documents describe a Playwright suite with 38 discovered tests: 14 API tests and 24 UI tests.
- The recorded full run on 30 November 2026 was 33 passed and 5 failed. The failures were retained as defects or mismatches rather than described as a passing suite.
- A targeted claimant-A/claimant-B ownership check recorded on 1 December 2026 returned HTTP 500 where the expected response was HTTP 403.
- The test strategy records that dashboard totals are compared with API list data, not queried directly from the database.
- The prompts above describe the process and requested work; this journal is not itself a new live test run.

For current implementation details and the exact test inventory, see [the framework README](../README.md), [the assessment test strategy](./assessment-test-strategy.md), [the test-case inventory](./Playwright-Test-Case-Inventory.txt), and [the existing AI working journal](./ai-working-journal.md).
