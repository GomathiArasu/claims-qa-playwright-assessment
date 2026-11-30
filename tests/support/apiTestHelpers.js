import { expect } from '@playwright/test';
import { CLAIM_TEST_DATA, incidentDateFromToday } from './claimTestData.js';

export async function getCsrfHeaders(page) {
  const response = await page.request.get('/api/auth/csrf');
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.headerName).toBeTruthy();

  const cookieValue = await page.evaluate(() => {
    const cookie = document.cookie.split('; ').find((value) => value.startsWith('XSRF-TOKEN='));
    return cookie?.slice('XSRF-TOKEN='.length) ?? null;
  });
  expect(cookieValue).toBeTruthy();

  return { [body.headerName]: decodeURIComponent(cookieValue) };
}

export function validClaimPayload(overrides = {}) {
  return {
    incidentDate: incidentDateFromToday(-1),
    incidentLocation: CLAIM_TEST_DATA.location.valid,
    claimAmount: CLAIM_TEST_DATA.amount.valid,
    description: `Playwright integration claim ${new Date().toISOString()}`,
    ...overrides,
  };
}
