import { test, expect } from '../support/test.js';

import { LoginPage } from '../support/page-objects/loginPage.js';
import { AdminDashboardPage } from '../support/page-objects/adminDashboardPage.js';
import { users } from '../support/fixtures/users.js';

test.describe('Authentication and route protection', () => {
  test('admin login succeeds and routes to dashboard', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.login(users.admin);

    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await loginPage.expectAdminDashboardVisible();
  });

  test('claimant login succeeds and routes to claims page', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.login(users.claimant);

    await expect(page).toHaveURL(/\/claims/);
    await loginPage.expectClaimsPageVisible();
  });

  test('invalid login is rejected', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.goto();
    await loginPage.fillEmail('wrong@example.com');
    await loginPage.fillPassword('wrongpassword');
    await loginPage.submit();

    await loginPage.expectOnLoginPage();
  });

  test('claimant cannot access admin route', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const dashboardPage = new AdminDashboardPage(page);

    await loginPage.login(users.claimant);
    await dashboardPage.goto();

    await expect(page).toHaveURL(/\/claims|\/login/);
  });

  test('logout clears auth cookies and blocks subsequent protected requests', async ({ page, context }) => {
    const loginPage = new LoginPage(page);

    await loginPage.login(users.claimant);

    const cookiesBeforeLogout = await context.cookies();
    expect(cookiesBeforeLogout.map((cookie) => cookie.name)).toEqual(
      expect.arrayContaining(['access_token', 'refresh_token'])
    );

    await loginPage.logout();
    await expect(page).toHaveURL(/\/login/);

    const cookiesAfterLogout = await context.cookies();
    expect.soft(cookiesAfterLogout.map((cookie) => cookie.name)).not.toContain('access_token');
    expect.soft(cookiesAfterLogout.map((cookie) => cookie.name)).not.toContain('refresh_token');

    const protectedResponse = await page.request.get('/api/claims', {
      failOnStatusCode: false,
    });
    expect.soft(protectedResponse.status()).toBe(401);
  });

  test('refresh endpoint renews the authenticated cookies', async ({ page, context }) => {
    const loginPage = new LoginPage(page);

    await loginPage.login(users.claimant);

    const refreshResponse = await page.request.post('/api/auth/refresh', {
      failOnStatusCode: false,
    });
    expect(refreshResponse.status()).toBe(204);

    const setCookieHeaders = (await refreshResponse.headersArray())
      .filter((header) => header.name.toLowerCase() === 'set-cookie')
      .map((header) => header.value);
    expect(setCookieHeaders.some((value) => value.startsWith('access_token='))).toBeTruthy();
    expect(setCookieHeaders.some((value) => value.startsWith('refresh_token='))).toBeTruthy();

    const cookieNames = (await context.cookies()).map((cookie) => cookie.name);
    expect(cookieNames).toEqual(expect.arrayContaining(['access_token', 'refresh_token']));
  });
});
