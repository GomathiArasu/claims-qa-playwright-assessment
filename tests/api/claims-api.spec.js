import { test, expect } from '../support/test.js';
import { users } from '../support/fixtures/users.js';
import { LoginPage } from '../support/page-objects/loginPage.js';
import { getCsrfHeaders, validClaimPayload } from '../support/apiTestHelpers.js';
import { CLAIM_STATUS, CLAIM_TEST_DATA, incidentDateFromToday } from '../support/claimTestData.js';
import { config } from '../../src/infrastructure/config.js';

async function loginAndReturnPage(page, user) {
  const loginPage = new LoginPage(page);

  await loginPage.goto();
  await loginPage.fillEmail(user.email);
  await loginPage.fillPassword(user.password);
  await loginPage.submit();
  await page.waitForURL(/\/claims|\/admin\//);
}

async function submitClaim(page, overrides = {}) {
  return page.request.post('/api/claims', {
    headers: await getCsrfHeaders(page),
    data: validClaimPayload(overrides),
    failOnStatusCode: false,
  });
}

async function updateClaimStatus(page, claimId, newStatus) {
  return page.request.patch(`/api/admin/claims/${claimId}/status`, {
    headers: await getCsrfHeaders(page),
    data: { newStatus },
    failOnStatusCode: false,
  });
}

const invalidPayloadCases = [
  ['zero claim amount', { claimAmount: CLAIM_TEST_DATA.amount.zero }],
  ['claim amount above the maximum', { claimAmount: CLAIM_TEST_DATA.amount.maximum + 1 }],
  ['future incident date', { incidentDate: incidentDateFromToday(1) }],
  ['short description', {
    description: 'D'.repeat(CLAIM_TEST_DATA.description.minimumLength - 1),
  }],
  ['long description', {
    description: 'D'.repeat(CLAIM_TEST_DATA.description.maximumLength + 1),
  }],
  ['short incident location', {
    incidentLocation: 'L'.repeat(CLAIM_TEST_DATA.location.minimumLength - 1),
  }],
  ['long incident location', {
    incidentLocation: 'L'.repeat(CLAIM_TEST_DATA.location.maximumLength + 1),
  }],
];

test.describe('Claims API coverage', () => {
  test('claimant can list claims through the API', async ({ page }) => {
    await loginAndReturnPage(page, users.claimant);

    const response = await page.request.get('/api/claims');
    expect(response.status()).toBe(200);
    expect(Array.isArray(await response.json())).toBeTruthy();
  });

  test('admin dashboard stats endpoint returns a structured response', async ({ page }) => {
    await loginAndReturnPage(page, users.admin);

    const response = await page.request.get('/api/admin/dashboard/stats?bypassCache=true');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toEqual(expect.objectContaining({
      totalUsers: expect.any(Number),
      totalClaims: expect.any(Number),
      claimsByStatus: expect.any(Object),
      cacheHit: expect.any(Boolean),
    }));
  });

  for (const [caseName, invalidFields] of invalidPayloadCases) {
    test(`server rejects claim with ${caseName}`, async ({ page }) => {
      await loginAndReturnPage(page, users.claimant);

      const beforeResponse = await page.request.get('/api/claims');
      expect(beforeResponse.status()).toBe(200);
      const claimsBefore = await beforeResponse.json();
      const claimIdsBefore = claimsBefore.map((claim) => claim.claimId).sort();

      const response = await submitClaim(page, invalidFields);
      const responseBody = await response.text();
      expect.soft(response.status(), responseBody).toBe(400);

      const afterResponse = await page.request.get('/api/claims');
      expect(afterResponse.status()).toBe(200);
      const claimsAfter = await afterResponse.json();
      expect(claimsAfter.map((claim) => claim.claimId).sort()).toEqual(claimIdsBefore);
    });
  }

  test('claimant is denied access to admin-only APIs', async ({ page }) => {
    await loginAndReturnPage(page, users.claimant);

    const responses = await Promise.all([
      page.request.get('/api/admin/users', { failOnStatusCode: false }),
      page.request.get('/api/admin/claims', { failOnStatusCode: false }),
      page.request.get('/api/admin/dashboard/stats', { failOnStatusCode: false }),
    ]);

    for (const response of responses) {
      expect(response.status()).toBe(403);
    }
  });

  test('admin can list users through the API', async ({ page }) => {
    await loginAndReturnPage(page, users.admin);

    const response = await page.request.get('/api/admin/users');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body)).toBeTruthy();
    expect(body).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: 'ADMIN' }),
    ]));
  });

  test('a different claimant cannot fetch another claimant claim', async ({ page, browser }) => {
    await loginAndReturnPage(page, users.claimant);

    const createResponse = await submitClaim(page);
    expect(createResponse.status()).toBe(201);
    const createdClaim = await createResponse.json();
    expect(createdClaim.claimId).toBeTruthy();

    const ownClaimResponse = await page.request.get(`/api/claims/${createdClaim.claimId}`);
    expect(ownClaimResponse.status()).toBe(200);

    const claimantBContext = await browser.newContext({ baseURL: config.appUrl });
    try {
      const claimantBPage = await claimantBContext.newPage();
      await loginAndReturnPage(claimantBPage, users.claimantB);

      const nonOwnerResponse = await claimantBPage.request.get(
        `/api/claims/${createdClaim.claimId}`,
        { failOnStatusCode: false }
      );
      const nonOwnerBody = await nonOwnerResponse.text();
      expect(nonOwnerResponse.status(), nonOwnerBody).toBe(403);
    } finally {
      await claimantBContext.close();
    }
  });

  test('illegal status transition is rejected and claimant sees the persisted status', async ({ page, browser }) => {
    await loginAndReturnPage(page, users.claimant);

    const createResponse = await submitClaim(page);
    expect(createResponse.status()).toBe(201);
    const createdClaim = await createResponse.json();

    const adminContext = await browser.newContext();
    try {
      const adminPage = await adminContext.newPage();
      await loginAndReturnPage(adminPage, users.admin);

      const allowedTransition = await updateClaimStatus(
        adminPage,
        createdClaim.claimId,
        CLAIM_STATUS.rejected
      );
      const allowedTransitionBody = await allowedTransition.text();
      expect(allowedTransition.status(), allowedTransitionBody).toBe(200);
      expect(JSON.parse(allowedTransitionBody).status).toBe(CLAIM_STATUS.rejected);

      const illegalTransition = await updateClaimStatus(
        adminPage,
        createdClaim.claimId,
        CLAIM_STATUS.approved
      );
      const errorBody = await illegalTransition.text();
      expect.soft(illegalTransition.status(), errorBody).toBe(400);

      const adminClaimsResponse = await adminPage.request.get('/api/admin/claims');
      expect(adminClaimsResponse.status()).toBe(200);
      const adminClaims = await adminClaimsResponse.json();
      expect(adminClaims.find((claim) => claim.claimId === createdClaim.claimId)?.status)
        .toBe(CLAIM_STATUS.rejected);
    } finally {
      await adminContext.close();
    }

    const claimantClaimResponse = await page.request.get(`/api/claims/${createdClaim.claimId}`);
    expect(claimantClaimResponse.status()).toBe(200);
    expect((await claimantClaimResponse.json()).status).toBe(CLAIM_STATUS.rejected);
  });

  test('dashboard totals and cache behavior match API data', async ({ page, browser }) => {
    await loginAndReturnPage(page, users.claimant);

    const createResponse = await submitClaim(page);
    expect(createResponse.status()).toBe(201);
    const createdClaim = await createResponse.json();

    const adminContext = await browser.newContext();
    let adminPage;
    let adminLoggedIn = false;
    let statusChanged = false;
    try {
      adminPage = await adminContext.newPage();
      await loginAndReturnPage(adminPage, users.admin);
      adminLoggedIn = true;

      const usersResponse = await adminPage.request.get('/api/admin/users');
      const claimsResponse = await adminPage.request.get('/api/admin/claims');
      expect(usersResponse.status()).toBe(200);
      expect(claimsResponse.status()).toBe(200);
      const allUsers = await usersResponse.json();
      const allClaims = await claimsResponse.json();

      const flushResponse = await adminPage.request.post('/api/admin/dashboard/flush-cache', {
        headers: await getCsrfHeaders(adminPage),
        failOnStatusCode: false,
      });
      expect(flushResponse.status()).toBe(204);

      const baselineResponse = await adminPage.request.get('/api/admin/dashboard/stats');
      expect(baselineResponse.status()).toBe(200);
      const baseline = await baselineResponse.json();
      expect.soft(baseline.cacheHit).toBe(false);
      expect(baseline.totalUsers).toBe(allUsers.length);
      expect(baseline.totalClaims).toBe(allClaims.length);
      expect(Object.values(baseline.claimsByStatus).reduce((sum, count) => sum + count, 0))
        .toBe(allClaims.length);

      const cachedResponse = await adminPage.request.get('/api/admin/dashboard/stats');
      expect(cachedResponse.status()).toBe(200);
      const cached = await cachedResponse.json();
      expect.soft(cached.cacheHit).toBe(true);
      expect.soft(cached.claimsByStatus).toEqual(baseline.claimsByStatus);

      const statusUpdate = await updateClaimStatus(
        adminPage,
        createdClaim.claimId,
        CLAIM_STATUS.underReview
      );
      const statusUpdateBody = await statusUpdate.text();
      expect(statusUpdate.status(), statusUpdateBody).toBe(200);
      statusChanged = true;

      const staleResponse = await adminPage.request.get('/api/admin/dashboard/stats');
      expect(staleResponse.status()).toBe(200);
      const stale = await staleResponse.json();
      expect.soft(stale.cacheHit).toBe(true);
      expect.soft(stale.claimsByStatus).toEqual(baseline.claimsByStatus);

      const freshResponse = await adminPage.request.get('/api/admin/dashboard/stats?bypassCache=true');
      expect(freshResponse.status()).toBe(200);
      const fresh = await freshResponse.json();
      expect(fresh.cacheHit).toBe(false);
      expect(fresh.totalClaims).toBe(baseline.totalClaims);
      expect(fresh.claimsByStatus[CLAIM_STATUS.submitted])
        .toBe(baseline.claimsByStatus[CLAIM_STATUS.submitted] - 1);
      expect(fresh.claimsByStatus[CLAIM_STATUS.underReview])
        .toBe((baseline.claimsByStatus[CLAIM_STATUS.underReview] || 0) + 1);
    } finally {
      try {
        if (adminLoggedIn) {
          if (statusChanged) {
            const restoreResponse = await updateClaimStatus(
              adminPage,
              createdClaim.claimId,
              CLAIM_STATUS.submitted
            );
            const restoreBody = await restoreResponse.text();
            expect(restoreResponse.status(), restoreBody).toBe(200);
          }

          const flushResponse = await adminPage.request.post('/api/admin/dashboard/flush-cache', {
            headers: await getCsrfHeaders(adminPage),
            failOnStatusCode: false,
          });
          expect(flushResponse.status()).toBe(204);
        }
      } finally {
        await adminContext.close();
      }
    }
  });
});
