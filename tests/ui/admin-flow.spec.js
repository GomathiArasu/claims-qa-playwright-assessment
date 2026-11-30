import { test, expect } from '../support/test.js';
import { LoginPage } from '../support/page-objects/loginPage.js';
import { ClaimsPage } from '../support/page-objects/claimsPage.js';
import { AdminDashboardPage } from '../support/page-objects/adminDashboardPage.js';
import { users } from '../support/fixtures/users.js';
import { getArtifactsForTest } from '../support/testArtifacts.js';
import { getCsrfHeaders, validClaimPayload } from '../support/apiTestHelpers.js';
import { CLAIM_STATUS, CLAIM_TEST_DATA, incidentDateFromToday } from '../support/claimTestData.js';
import { config } from '../../src/infrastructure/config.js';

const WEBSOCKET_TIMEOUTS = Object.freeze({
  handshakeMs: 5_000,
  reconnectingMs: 10_000,
  retryMs: 15_000,
  messageMs: 20_000,
  connectedMs: 25_000,
});

test.describe('Admin workflow and dashboard checks', () => {
  test('admin can update a submitted claim to under review', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const loginPage = new LoginPage(page);
    const claimsPage = new ClaimsPage(page);
    const dashboardPage = new AdminDashboardPage(page);

    await loginPage.login(users.claimant);
    await claimsPage.openNewClaim();
    await claimsPage.fillIncidentDate(incidentDateFromToday(-30));
    await claimsPage.fillIncidentLocation(CLAIM_TEST_DATA.location.valid);
    await claimsPage.fillClaimAmount(CLAIM_TEST_DATA.amount.valid);
    await artifacts.captureStep('claim-form-step-1');
    await claimsPage.clickNext();
    await claimsPage.fillDescription(CLAIM_TEST_DATA.description.valid);
    await artifacts.captureStep('claim-form-step-2');
    await claimsPage.clickNext();
    await artifacts.captureStep('claim-review-step');
    await claimsPage.clickSubmitClaim();
    await artifacts.captureStep('claim-submitted');
    await loginPage.logout();

    await loginPage.login(users.admin);
    await dashboardPage.goToClaimsList();
    await expect(page).toHaveURL(/\/admin\//);

    await dashboardPage.setStatus(CLAIM_STATUS.underReview);
    await dashboardPage.confirmStatusUpdate();
    await dashboardPage.expectStatusVisible('Under Review');
    await artifacts.captureScreenshot('admin-status-update');
  });

  test('dashboard cache controls remain usable without breaking the page', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const loginPage = new LoginPage(page);
    const dashboardPage = new AdminDashboardPage(page);

    await loginPage.login(users.admin);
    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    await dashboardPage.clickLoadFromCache();
    await dashboardPage.expectCacheBadgeVisible();
    await artifacts.captureScreenshot('dashboard-cache-load');

    await dashboardPage.clickFlushCache();
    await dashboardPage.expectLoaded();
    await artifacts.captureScreenshot('dashboard-cache-flush');
  });

  test('realtime connection status indicator is visible for authenticated users', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const loginPage = new LoginPage(page);
    const dashboardPage = new AdminDashboardPage(page);

    await loginPage.login(users.admin);
    await dashboardPage.goto();
    await dashboardPage.expectStatusIndicatorVisible();
    await dashboardPage.expectConnectionStatusPattern(/^Connection status: Live$/i);
    await artifacts.captureScreenshot('realtime-status');
  });

  test('claimant receives the admin status change over the authenticated websocket', async ({ page, browser }) => {
    const loginPage = new LoginPage(page);
    const dashboardPage = new AdminDashboardPage(page);
    const receivedMessages = [];

    page.on('websocket', (websocket) => {
      if (!websocket.url().endsWith('/api/ws/claims')) return;

      websocket.on('framereceived', ({ payload }) => {
        if (typeof payload !== 'string' || !payload.startsWith('{')) return;
        receivedMessages.push(JSON.parse(payload));
      });
    });

    await loginPage.login(users.claimant);
    await expect(dashboardPage.locator('statusIndicator'))
      .toHaveAttribute('aria-label', /Connection status: Live/i);

    const createResponse = await page.request.post('/api/claims', {
      headers: await getCsrfHeaders(page),
      data: validClaimPayload(),
      failOnStatusCode: false,
    });
    expect(createResponse.status()).toBe(201);
    const createdClaim = await createResponse.json();

    const adminContext = await browser.newContext({ baseURL: config.appUrl });
    let adminPage;
    let statusChanged = false;
    try {
      adminPage = await adminContext.newPage();
      const adminLoginPage = new LoginPage(adminPage);
      await adminLoginPage.login(users.admin);

      const statusResponse = await adminPage.request.patch(
        `/api/admin/claims/${createdClaim.claimId}/status`,
        {
          headers: await getCsrfHeaders(adminPage),
          data: { newStatus: CLAIM_STATUS.underReview },
          failOnStatusCode: false,
        }
      );
      const statusResponseBody = await statusResponse.text();
      expect(statusResponse.status(), statusResponseBody).toBe(200);
      statusChanged = true;

      await expect.poll(
        () => receivedMessages.find((message) =>
          message.type === 'CLAIM_STATUS_CHANGED'
          && message.claimId === createdClaim.claimId
          && message.newStatus === CLAIM_STATUS.underReview),
        { timeout: WEBSOCKET_TIMEOUTS.messageMs }
      ).toBeTruthy();
    } finally {
      if (statusChanged) {
        const restoreResponse = await adminPage.request.patch(
          `/api/admin/claims/${createdClaim.claimId}/status`,
          {
            headers: await getCsrfHeaders(adminPage),
            data: { newStatus: CLAIM_STATUS.submitted },
            failOnStatusCode: false,
          }
        );
        expect(restoreResponse.status()).toBe(200);
      }
      await adminContext.close();
    }
  });

  test('authenticated websocket reconnects after a network interruption', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboardPage = new AdminDashboardPage(page);

    await page.addInitScript(() => {
      const sockets = [];
      Object.defineProperty(window, '__qaWebSockets', { value: sockets });
      window.WebSocket = new Proxy(window.WebSocket, {
        construct(target, args, newTarget) {
          const socket = Reflect.construct(target, args, newTarget);
          sockets.push(socket);
          return socket;
        },
      });
    });

    await loginPage.login(users.claimant);
    const statusIndicator = dashboardPage.locator('statusIndicator');
    await expect(statusIndicator).toHaveAttribute('aria-label', /Connection status: Live/i);

    const socketCount = await page.evaluate(() => window.__qaWebSockets.length);
    await page.evaluate(() => window.__qaWebSockets.at(-1).close());
    await expect(statusIndicator).toHaveAttribute(
      'aria-label',
      /Connection status: Reconnecting/i,
      { timeout: WEBSOCKET_TIMEOUTS.reconnectingMs }
    );

    await expect.poll(
      () => page.evaluate(() => window.__qaWebSockets.length),
      { timeout: WEBSOCKET_TIMEOUTS.retryMs }
    )
      .toBeGreaterThan(socketCount);
    await expect(statusIndicator).toHaveAttribute(
      'aria-label',
      /Connection status: Live/i,
      { timeout: WEBSOCKET_TIMEOUTS.connectedMs }
    );
  });

  test('websocket handshake rejects missing and invalid tokens', async ({ browser }) => {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(`${config.appUrl}/login`);

      const websocketBase = `${config.bffUrl.replace(/^http/, 'ws')}/api/ws/claims`;
      const outcomes = await page.evaluate(
        async ({ urls, timeoutMs }) => Promise.all(urls.map((url) => new Promise((resolve) => {
          const websocket = new WebSocket(url);
          let settled = false;
          const timeout = setTimeout(() => finish('timeout'), timeoutMs);

          function finish(outcome) {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            if (websocket.readyState < WebSocket.CLOSING) websocket.close();
            resolve(outcome);
          }

          websocket.addEventListener('open', () => finish('open'));
          websocket.addEventListener('error', () => finish('error'));
          websocket.addEventListener('close', () => finish('closed'));
        }))),
        {
          urls: [websocketBase, `${websocketBase}?token=invalid`],
          timeoutMs: WEBSOCKET_TIMEOUTS.handshakeMs,
        }
      );

      expect(outcomes).not.toContain('open');
    } finally {
      await context.close();
    }
  });
});
