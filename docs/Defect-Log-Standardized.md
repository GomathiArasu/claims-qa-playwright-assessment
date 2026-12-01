# Standardized Live Defect Log

## Claims Application — Playwright Assessment

**Evidence cutoff:** 1 December 2026  
**Environment:** Local comparison stack; this is not evidence from QA, UAT, or production  
**Scope:** Five defects reproduced by live Playwright tests, with UI observations recorded separately below. Source-only risks and historical automation issues are intentionally excluded.

## Record notes

- IDs D-01 through D-05 are local references already used in the assessment inventory. No issue-tracker integration or tracker-generated IDs were evidenced.
- UI-OBS-01 and UI-OBS-02 are local observation references, not tracker-generated defect IDs; they are not included in the reproduced-defect summary.
- Severity reflects the observed impact in this environment. Priority is a provisional QA recommendation, not business-approved triage.
- Reporter name, assignee, application build/version, and exact browser version were not captured; they are marked as unknown/to be confirmed.
- The retained full-suite artifacts dated 1 December 2026 contain 38 test result records: 33 passed and 5 failed, with retries disabled. Result files were written between approximately 17:38 and 17:40 local time (UTC+05:30). The assessment inventory also records a 33/38 full-suite run on 30 November. The current artifacts do not contain a tracker status or a fix/retest record.
- Test result artifacts retain status/assertion errors and browser artifacts. Complete serialized request bodies are not retained for every failing API case; no payload values are invented below.

## Defect summary

| ID | Title | Severity | Proposed priority | Linked test | Evidence status |
|---|---|---|---|---|---|
| D-01 | Logout leaves authentication cookies usable | High | P1 | AUTH-05 | Reproduced |
| D-02 | Future incident date returns HTTP 500 | Medium | P2 | API-05 | Reproduced |
| D-03 | Non-owner claim lookup returns HTTP 500 instead of 403 | Medium | P2 | API-12 | Reproduced |
| D-04 | Illegal claim transition returns HTTP 500 instead of 400 | Medium | P2 | API-13 | Reproduced |
| D-05 | Repeated dashboard stats requests do not report a cache hit | Medium | P2 | API-14 | Reproduced |

---

## D-01 — Logout leaves authentication cookies usable

| Field | Value |
|---|---|
| Defect ID | D-01 — local document reference; not tracker-generated |
| Title / Summary | Logout redirects to `/login` but leaves `access_token` and `refresh_token` present, and a protected request still succeeds |
| Project / Module | Claims Application — Authentication / Logout |
| Environment | Local comparison stack: UI `http://localhost:3101`; BFF `http://localhost:8190`; Claims Service `http://localhost:8181`. Build/version not recorded. |
| Browser / Device / OS | Playwright `chromium` project using Desktop Chrome profile; exact browser version not recorded. Windows host; OS build not recorded. |
| Defect type | Functional — session management |
| Severity | High — the same browser context remains authenticated after the user logs out |
| Priority | P1 — provisional QA recommendation; confirm with triage |
| Reported by / Date | QA assessment; individual reporter name not recorded / 1 December 2026 |
| Assigned to | Unassigned; triage owner to assign |
| Linked item | AUTH-05; BFF contract `POST /api/auth/logout` |

**Preconditions**

- Local comparison stack is available.
- A claimant test account is configured in the ignored local environment file.
- Browser context is authenticated as that claimant.

**Steps to reproduce**

1. Open the application login page and sign in as the claimant.
2. Confirm the authenticated context has `access_token` and `refresh_token` cookies.
3. Use the UI logout control.
4. Confirm the browser navigates to `/login`.
5. Inspect cookie names in the same browser context.
6. Send `GET /api/claims` from that context.

**Test data used**

- Role: configured claimant test account; credentials are not included.
- Request after logout: `GET /api/claims`.
- Cookie values are not copied into this document.

**Expected result**

- Per the recorded BFF contract, logout returns HTTP 204 and clears authentication cookies.
- A subsequent protected `GET /api/claims` is rejected with HTTP 401.

**Actual result**

- The UI navigated to `/login`.
- The context still contained cookie names `access_token`, `refresh_token`, and `XSRF-TOKEN`.
- The subsequent protected `GET /api/claims` returned HTTP 200 instead of 401.

**Reproducibility**

- Failed in the full live runs recorded for 30 November and 1 December 2026; retries were disabled. Exact per-run repetition count beyond those runs was not recorded.

**Attachments**

- [result.json](../test-results/Logs/ui-auth-spec-js-authentication-and-route-protection-logout-clears-auth-cookies-and-blocks-subsequent-protected-requests/result.json) — cookie assertion failures and protected-request status.
- [test.log](../test-results/Logs/ui-auth-spec-js-authentication-and-route-protection-logout-clears-auth-cookies-and-blocks-subsequent-protected-requests/test.log)
- [Screenshots folder](../test-results/Screenshots/ui-auth-spec-js-authentication-and-route-protection-logout-clears-auth-cookies-and-blocks-subsequent-protected-requests/)
- [Video](../test-results/Videos/ui-auth-spec-js-authentication-and-route-protection-logout-clears-auth-cookies-and-blocks-subsequent-protected-requests/video.webm)
- [Playwright trace](../playwright-output/ui-auth-Authentication-and-a3294-bsequent-protected-requests-chromium/trace.zip)
- No HAR was recorded.

**Status**

Open in this evidence log; no fix, retest, or closure evidence was available. External tracker status is unknown.

---

## D-02 — Future incident date returns HTTP 500

| Field | Value |
|---|---|
| Defect ID | D-02 — local document reference; not tracker-generated |
| Title / Summary | `POST /api/claims` returns HTTP 500 for a future incident date instead of the documented HTTP 400 validation response |
| Project / Module | Claims Application — Claims / Submission Validation |
| Environment | Local comparison stack: UI `http://localhost:3101`; BFF `http://localhost:8190`; Claims Service `http://localhost:8181`. Build/version not recorded. |
| Browser / Device / OS | Playwright `chromium` project using Desktop Chrome profile; exact browser version not recorded. Windows host; OS build not recorded. |
| Defect type | API — validation/error contract |
| Severity | Medium — invalid business input is surfaced as a server error |
| Priority | P2 — provisional QA recommendation; confirm with triage |
| Reported by / Date | QA assessment; individual reporter name not recorded / 1 December 2026 |
| Assigned to | Unassigned; triage owner to assign |
| Linked item | API-05; BFF contract `POST /api/claims` |

**Preconditions**

- Local comparison stack is available.
- A claimant test account is authenticated.
- The current claim list is recorded before submitting invalid data.

**Steps to reproduce**

1. Sign in as the claimant.
2. Record the current claim IDs with `GET /api/claims`.
3. Submit `POST /api/claims` using a future incident date (the test generates a date one day after the run date).
4. Check the response status and then read the claim list again.

**Test data used**

- Role: configured claimant test account; credentials are not included.
- Relevant input: incident date one day in the future.
- Other claim fields were generated by the test. The complete serialized request body was not retained in the failing result summary.

**Expected result**

- HTTP 400 validation error for a future incident date.
- The claim list remains unchanged.

**Actual result**

- HTTP 500 with a generic internal-server-error response for `/api/claims`.
- The test's unchanged-claim-list assertion passed; no newly created claim was observed.
- Retained response excerpt:

```json
{"timestamp":"2026-12-01T12:08:46.392Z","status":500,"error":"Internal Server Error","path":"/api/claims"}
```

**Reproducibility**

- Failed in the full live runs recorded for 30 November and 1 December 2026; retries were disabled. Exact per-run repetition count beyond those runs was not recorded.

**Attachments**

- [result.json](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-server-rejects-claim-with-future-incident-date/result.json) — exact observed 500 response excerpt and 400 expectation.
- [test.log](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-server-rejects-claim-with-future-incident-date/test.log)
- [Screenshots folder](../test-results/Screenshots/api-claims-api-spec-js-claims-api-coverage-server-rejects-claim-with-future-incident-date/)
- [Video](../test-results/Videos/api-claims-api-spec-js-claims-api-coverage-server-rejects-claim-with-future-incident-date/video.webm)
- [Playwright trace](../playwright-output/api-claims-api-Claims-API--618e5-m-with-future-incident-date-chromium/trace.zip)
- No HAR was recorded.

**Status**

Open in this evidence log; no fix, retest, or closure evidence was available. External tracker status is unknown.

---

## D-03 — Non-owner claim lookup returns HTTP 500 instead of 403

| Field | Value |
|---|---|
| Defect ID | D-03 — local document reference; not tracker-generated |
| Title / Summary | A second claimant requesting another claimant's claim receives HTTP 500 instead of HTTP 403 |
| Project / Module | Claims Application — Claims / Ownership Authorization |
| Environment | Local comparison stack: UI `http://localhost:3101`; BFF `http://localhost:8190`; Claims Service `http://localhost:8181`. Build/version not recorded. |
| Browser / Device / OS | Playwright `chromium` project; claimant sessions used separate browser contexts. Exact browser version not recorded. Windows host; OS build not recorded. |
| Defect type | API — authorization response contract |
| Severity | Medium — the request was denied, but the documented authorization response is not returned; no claim payload was observed |
| Priority | P2 — provisional QA recommendation; confirm with triage |
| Reported by / Date | QA assessment; individual reporter name not recorded / 1 December 2026 |
| Assigned to | Unassigned; triage owner to assign |
| Linked item | API-12; BFF contract `GET /api/claims/{claimId}` |

**Preconditions**

- Local comparison stack is available.
- Distinct claimant A and claimant B test accounts are configured.
- The claim is created by claimant A and is readable by its owner.

**Steps to reproduce**

1. Sign in as claimant A and create a valid claim.
2. Fetch that claim as claimant A and confirm HTTP 200.
3. Open a separate browser context and sign in as claimant B.
4. Send `GET /api/claims/9b4679ee-6924-491c-beb4-7280aa6ec338` as claimant B.
5. Inspect the response status and body.

**Test data used**

- Owner: claimant A test account.
- Requester: separate claimant B test account.
- Test claim ID in the retained response path: `9b4679ee-6924-491c-beb4-7280aa6ec338`.
- No account credentials or claim payload are included.

**Expected result**

- HTTP 403 Forbidden for a claim owned by another user.
- No claim data is returned to claimant B.

**Actual result**

- HTTP 500 Internal Server Error for `GET /api/claims/9b4679ee-6924-491c-beb4-7280aa6ec338`, rather than 403.
- The retained response was a generic internal-server-error body. No claim payload was returned; this evidence does not establish data disclosure.
- Retained response excerpt:

```json
{"timestamp":"2026-12-01T12:09:11.608Z","status":500,"error":"Internal Server Error","path":"/api/claims/9b4679ee-6924-491c-beb4-7280aa6ec338"}
```

**Reproducibility**

- The failure is present in the 1 December full-suite artifacts. The assessment inventory also records a separate claimant-A/claimant-B targeted rerun on 1 December with the same 500-versus-403 result. Exact total attempts were not recorded. Retries were disabled.

**Attachments**

- [result.json](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-a-different-claimant-cannot-fetch-another-claimant-claim/result.json) — observed status, response path, and expected status.
- [test.log](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-a-different-claimant-cannot-fetch-another-claimant-claim/test.log)
- [Screenshots folder](../test-results/Screenshots/api-claims-api-spec-js-claims-api-coverage-a-different-claimant-cannot-fetch-another-claimant-claim/)
- [Video](../test-results/Videos/api-claims-api-spec-js-claims-api-coverage-a-different-claimant-cannot-fetch-another-claimant-claim/video.webm)
- [Playwright trace](../playwright-output/api-claims-api-Claims-API--ae7a0-etch-another-claimant-claim-chromium/trace.zip)
- No HAR was recorded.

**Status**

Open in this evidence log; no fix, retest, or closure evidence was available. External tracker status is unknown.

---

## D-04 — Illegal claim transition returns HTTP 500 instead of 400

| Field | Value |
|---|---|
| Defect ID | D-04 — local document reference; not tracker-generated |
| Title / Summary | `PATCH /api/admin/claims/{claimId}/status` returns HTTP 500 for `REJECTED` to `APPROVED` instead of HTTP 400 |
| Project / Module | Claims Application — Admin / Claim Status Transition |
| Environment | Local comparison stack: UI `http://localhost:3101`; BFF `http://localhost:8190`; Claims Service `http://localhost:8181`. Build/version not recorded. |
| Browser / Device / OS | Playwright `chromium` project; claimant and admin used separate contexts. Exact browser version not recorded. Windows host; OS build not recorded. |
| Defect type | API — business-rule/error contract |
| Severity | Medium — illegal operation is reported as a server error; the claim remained rejected in the observed run |
| Priority | P2 — provisional QA recommendation; confirm with triage |
| Reported by / Date | QA assessment; individual reporter name not recorded / 1 December 2026 |
| Assigned to | Unassigned; triage owner to assign |
| Linked item | API-13; BFF contract `PATCH /api/admin/claims/{claimId}/status` |

**Preconditions**

- Local comparison stack is available.
- Claimant and admin test accounts are configured.
- A claim is created and successfully transitioned from `SUBMITTED` to `REJECTED`.

**Steps to reproduce**

1. Sign in as claimant and create a valid claim.
2. In an admin context, transition the claim from `SUBMITTED` to `REJECTED`; confirm HTTP 200.
3. Submit `PATCH /api/admin/claims/be884a15-faf0-43cc-ba06-61f5b85303a4/status` with `{"newStatus":"APPROVED"}`.
4. Inspect the response.
5. Read the admin claim list and the owner's claim; verify the persisted status.

**Test data used**

- Claim ID in the retained response path: `be884a15-faf0-43cc-ba06-61f5b85303a4`.
- Initial state for the rejected operation: `REJECTED`.
- Request body for the illegal transition: `{"newStatus":"APPROVED"}`.
- Claimant and admin credentials are not included.

**Expected result**

- HTTP 400 for the invalid transition.
- The claim remains `REJECTED`.

**Actual result**

- The illegal transition returned HTTP 500 instead of 400.
- Follow-up assertions passed: admin and claimant views still showed `REJECTED`; the transition did not change persisted status in this run.
- Retained response excerpt:

```json
{"timestamp":"2026-12-01T12:09:19.743Z","status":500,"error":"Internal Server Error","path":"/api/admin/claims/be884a15-faf0-43cc-ba06-61f5b85303a4/status"}
```

**Reproducibility**

- Failed in the full live runs recorded for 30 November and 1 December 2026; retries were disabled. Exact per-run repetition count beyond those runs was not recorded.

**Attachments**

- [result.json](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-illegal-status-transition-is-rejected-and-claimant-sees-the-persisted-status/result.json) — actual 500 and expected 400.
- [test.log](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-illegal-status-transition-is-rejected-and-claimant-sees-the-persisted-status/test.log)
- [Screenshots folder](../test-results/Screenshots/api-claims-api-spec-js-claims-api-coverage-illegal-status-transition-is-rejected-and-claimant-sees-the-persisted-status/)
- [Video](../test-results/Videos/api-claims-api-spec-js-claims-api-coverage-illegal-status-transition-is-rejected-and-claimant-sees-the-persisted-status/video.webm)
- [Playwright trace](../playwright-output/api-claims-api-Claims-API--034e5-t-sees-the-persisted-status-chromium/trace.zip)
- No HAR was recorded.

**Status**

Open in this evidence log; no fix, retest, or closure evidence was available. External tracker status is unknown.

---

## D-05 — Repeated dashboard stats requests do not report a cache hit

| Field | Value |
|---|---|
| Defect ID | D-05 — local document reference; not tracker-generated |
| Title / Summary | Repeated normal dashboard stats requests return `cacheHit: false`; post-update results are fresh instead of the expected cached snapshot |
| Project / Module | Claims Application — Admin / Dashboard Stats Cache |
| Environment | Local comparison stack: UI `http://localhost:3101`; BFF `http://localhost:8190`; Claims Service `http://localhost:8181`. Build/version not recorded. |
| Browser / Device / OS | Playwright `chromium` project; requests issued from an admin browser context. Exact browser version not recorded. Windows host; OS build not recorded. |
| Defect type | API — cache behavior |
| Severity | Medium — the documented cache-hit/stale-snapshot behavior was not observed; dashboard data was available and totals matched list APIs |
| Priority | P2 — provisional QA recommendation; confirm with triage |
| Reported by / Date | QA assessment; individual reporter name not recorded / 1 December 2026 |
| Assigned to | Unassigned; triage owner to assign |
| Linked item | API-14; BFF contract `GET /api/admin/dashboard/stats` and `POST /api/admin/dashboard/flush-cache` |

**Preconditions**

- Local comparison stack is available.
- An admin test account is authenticated.
- A test claim exists and can be changed by the admin.

**Steps to reproduce**

1. Read the users and admin claims APIs to establish reference totals.
2. Flush the dashboard cache using `POST /api/admin/dashboard/flush-cache`.
3. Request `GET /api/admin/dashboard/stats` and record the baseline response.
4. Request the same stats endpoint again without bypassing cache.
5. Change the test claim from `SUBMITTED` to `UNDER_REVIEW`.
6. Request stats again without bypassing cache.
7. Request stats with `?bypassCache=true` and compare the response.

**Test data used**

- Role: configured admin test account; credentials are not included.
- Request sequence: flush-cache; normal stats request; repeated normal stats request; claim status update; normal stats request; bypass-cache stats request.
- Claim IDs and full dashboard JSON bodies are not included in the retained failure summary.
- Counts below are the snapshot from this test run, not fixed expected values for future runs.

**Expected result**

- Flush returns HTTP 204.
- After the first baseline calculation, repeated normal requests report `cacheHit: true`.
- After the status change, the normal cached response reports a hit and retains the prior snapshot; `bypassCache=true` returns fresh counts with `cacheHit: false`.

**Actual result**

- The test progressed past the flush and baseline checks.
- Repeated and post-update normal requests returned `cacheHit: false` instead of `true`.
- For the retained 1 December run, the expected cached status counts were `REJECTED=18`, `SUBMITTED=74`, `UNDER_REVIEW=13`; the post-update normal response instead had `REJECTED=18`, `SUBMITTED=73`, `UNDER_REVIEW=14`.
- The bypass request returned fresh data with `cacheHit: false`. Totals matched API list data in the recorded run.
- The failure summary retains assertion differences, not the complete dashboard response body.

**Reproducibility**

- Failed in the full live runs recorded for 30 November and 1 December 2026; retries were disabled. The exact count values varied by run and are not constants.

**Attachments**

- [result.json](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-dashboard-totals-and-cache-behavior-match-api-data/result.json) — cache-hit assertion failures and retained count difference.
- [test.log](../test-results/Logs/api-claims-api-spec-js-claims-api-coverage-dashboard-totals-and-cache-behavior-match-api-data/test.log)
- [Screenshots folder](../test-results/Screenshots/api-claims-api-spec-js-claims-api-coverage-dashboard-totals-and-cache-behavior-match-api-data/)
- [Video](../test-results/Videos/api-claims-api-spec-js-claims-api-coverage-dashboard-totals-and-cache-behavior-match-api-data/video.webm)
- [Playwright trace](../playwright-output/api-claims-api-Claims-API--d31d0-che-behavior-match-API-data-chromium/trace.zip)
- No HAR was recorded.

**Status**

Open in this evidence log; no fix, retest, or closure evidence was available. External tracker status is unknown.

## UI observations (not confirmed defects)

These observations are recorded separately from D-01 through D-05. They are not assigned severity or priority because the available evidence does not establish a requirement threshold or a confirmed defect.

### UI-OBS-01 — Claims content not immediately visible after claimant login

| Field | Value |
|---|---|
| Observation ID | UI-OBS-01 — local document reference; not tracker-generated |
| Project / Module | Claims Application — Claimant / My Claims |
| Environment | Local UI `http://localhost:3101`; build/version not recorded |
| Browser / Device / OS | Chrome via MCP; exact browser version not recorded. Windows host; OS build not recorded. |
| Evidence type | Live MCP browser observation |
| Preconditions | Claimant login form at `/login`; claimant test account. Credentials omitted. |
| Steps observed | 1. Submit the claimant login form. 2. Observe the route transition to `/claims` and the rendered page. |
| Live observation | In a slow replay, the URL changed to `/claims`, but the immediate screenshot and successive accessibility snapshots showed a blank app surface. In a separate successful post-login capture, the page showed `Welcome, Test Claimant`, `My Claims`, and a populated claims table. |
| “No claim yet to view” message | Not observed in the captured states. |
| Timing / reproducibility | Exact delay was not measured; repeatability was not established. The blank transition and successful list render were observed in separate runs. |
| Assessment | Observation only. Retest with measured timings and an agreed loading-time expectation before classifying as a defect. |
| Attachments | No screenshot, video, or log file was saved to the project. The browser observations were available in the MCP session only. |
| Status | Observation — retest required; not included in the defect summary. |

### UI-OBS-02 — Admin “View Details” does not open a claim details view

| Field | Value |
|---|---|
| Observation ID | UI-OBS-02 — local document reference; not tracker-generated |
| Project / Module | Claims Application — Admin / Claims Management |
| Environment | Local UI `http://localhost:3101/admin/claims`; build/version not recorded |
| Browser / Device / OS | Chrome via MCP; exact browser version not recorded. Windows host; OS build not recorded. |
| Evidence type | Live MCP browser observation and source review |
| Preconditions | Admin session on the claims management page. Credentials omitted. |
| Steps observed | 1. Open `/admin/claims`. 2. Click the first visible row’s `View Details` button. 3. Observe the route and page content. |
| Live observation | The page identified `Admin User`, showed `Claims Management`, a count of `108` claims, and a `Live` connection status. After clicking `View Details`, the route remained `/admin/claims`; no claim details page or modal opened. Three `Details view coming soon` toast messages were already visible in the initial page snapshot, before my click, so their appearance is not attributed to that click. After the messages cleared, a further click still did not open a details view. |
| Source evidence | The admin table and card handlers call `toast('Details view coming soon')` ([admin-claims-table.tsx](../../demo-app-ui/src/features/admin/components/admin-claims-table.tsx); [admin-claims-cards.tsx](../../demo-app-ui/src/features/admin/components/admin-claims-cards.tsx)). A `ClaimDetailModal` component calls `claimsApi.getClaim({ claimId })` and renders claim data ([claim-detail-modal.tsx](../../demo-app-ui/src/features/claims/components/claim-detail-modal.tsx)); the Claims API contract defines `GET /api/claims/{claimId}` as “Get claim details” ([claims-api.yml](../../claims-service/src/main/resources/openapi/claims-api.yml)). No usage of `ClaimDetailModal` was found in the UI source search. |
| Assessment | Live behavior and source confirm that the admin action does not open details. The API and modal show a details capability exists, but an explicit admin requirement was not located; confirm acceptance criteria before classifying severity or priority. |
| Attachments | No screenshot, video, or log file was saved to the project. The browser observations were available in the MCP session only. |
| Status | Observation — requirement confirmation required; not included in the defect summary. |

## Evidence references

- [Playwright test case inventory](./Playwright-Test-Case-Inventory.txt) — documented contract expectations, actions, and prior live observations.
- [Assessment overview](./assessment-overview.md) — local comparison stack and prior run summary.
- [Earlier defect log](./assessment-defect-log.md) — additional source-review observations are labeled there and are not included as live defects in this document.
