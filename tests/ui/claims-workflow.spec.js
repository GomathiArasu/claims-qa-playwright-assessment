import { test, expect } from '../support/test.js';
import { LoginPage } from '../support/page-objects/loginPage.js';
import { ClaimsPage } from '../support/page-objects/claimsPage.js';
import { users } from '../support/fixtures/users.js';
import { getArtifactsForTest } from '../support/testArtifacts.js';
import { CLAIM_TEST_DATA, incidentDateFromToday } from '../support/claimTestData.js';

async function loginAsClaimant(page) {
  const loginPage = new LoginPage(page);
  await loginPage.login(users.claimant);
  return loginPage;
}

async function loginAndOpenNewClaim(page) {
  await loginAsClaimant(page);
  const claimsPage = new ClaimsPage(page);
  await claimsPage.openNewClaim();
  return claimsPage;
}

async function fillValidStepOne(
  claimsPage,
  {
    date = incidentDateFromToday(-30),
    location = CLAIM_TEST_DATA.location.valid,
    amount = CLAIM_TEST_DATA.amount.valid,
  } = {}
) {
  await claimsPage.fillIncidentDate(date);
  await claimsPage.fillIncidentLocation(location);
  await claimsPage.fillClaimAmount(amount);
}

test.describe('Claim creation and validation', () => {
  test('claimant submits a valid claim through the wizard', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const claimsPage = await loginAndOpenNewClaim(page);
    await artifacts.captureStep('after-login');

    await fillValidStepOne(claimsPage);
    await artifacts.captureStep('step-1-filled');
    await claimsPage.clickNext();

    await claimsPage.fillDescription(CLAIM_TEST_DATA.description.valid);
    await artifacts.captureStep('step-2-filled');
    await claimsPage.clickNext();

    await claimsPage.expectReviewVisible();
    await artifacts.captureStep('review-step');
    await claimsPage.clickSubmitClaim();

    await expect(page).toHaveURL(/\/claims$/);
    await claimsPage.expectStatusVisible();
    await artifacts.captureStep('after-submit');
  });

  test('claim validation rejects invalid claim values', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage, {
      date: incidentDateFromToday(1),
      location: 'L'.repeat(CLAIM_TEST_DATA.location.minimumLength - 1),
      amount: CLAIM_TEST_DATA.amount.zero,
    });
    await claimsPage.blurClaimAmount();

    await claimsPage.expectIncidentDateErrorContains(/cannot be in the future/i);
    await claimsPage.expectIncidentLocationErrorContains(/at least 5 characters/i);
    await claimsPage.expectClaimAmountErrorContains(/at least \$0\.01/i);
    await artifacts.captureScreenshot('invalid-values');
  });

  test('description length validation is enforced for claims', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage);
    await claimsPage.clickNext();

    await claimsPage.fillDescription(
      'D'.repeat(CLAIM_TEST_DATA.description.minimumLength - 1)
    );
    await claimsPage.blurDescription();
    await claimsPage.expectDescriptionErrorContains(/at least 10 characters/i);

    const longText = 'A'.repeat(CLAIM_TEST_DATA.description.maximumLength + 1);
    await claimsPage.fillDescription(longText);
    await claimsPage.blurDescription();
    await claimsPage.expectDescriptionValue(
      'A'.repeat(CLAIM_TEST_DATA.description.maximumLength)
    );
    await artifacts.captureScreenshot('description-validation');
  });

  test('claim list contains no delete action for claimant workflow', async ({ page }, testInfo) => {
    const artifacts = getArtifactsForTest(testInfo);
    const claimsPage = new ClaimsPage(page);

    const loginPage = await loginAsClaimant(page);
    await claimsPage.goto();
    await loginPage.expectClaimsPageVisible();
    await claimsPage.expectNoDeleteAction();
    await artifacts.captureScreenshot('no-delete-control');
  });
});

test.describe('Additional claim wizard UI cases', () => {
  test('step one keeps Next disabled until the required fields are valid', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);

    await expect(claimsPage.locator('nextButton')).toBeDisabled();
  });

  test('claim amount above one million is rejected', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage, {
      amount: CLAIM_TEST_DATA.amount.maximum + 1,
    });
    await claimsPage.blurClaimAmount();

    await claimsPage.expectClaimAmountErrorContains(/cannot exceed \$1,000,000/i);
    await expect(claimsPage.locator('nextButton')).toBeDisabled();
  });

  test('location input enforces the 200-character maximum', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    const longLocation = 'L'.repeat(CLAIM_TEST_DATA.location.maximumLength + 1);
    await fillValidStepOne(claimsPage, { location: longLocation });

    await expect(claimsPage.locator('incidentLocationInput'))
      .toHaveValue('L'.repeat(CLAIM_TEST_DATA.location.maximumLength));
  });

  test('minimum valid amount and location advance to supporting details', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage, {
      location: 'L'.repeat(CLAIM_TEST_DATA.location.minimumLength),
      amount: CLAIM_TEST_DATA.amount.minimum,
    });

    await expect(claimsPage.locator('nextButton')).toBeEnabled();
    await claimsPage.clickNext();
    await expect(page.getByRole('heading', { name: 'Supporting Details' })).toBeVisible();
  });

  test('description at the minimum length advances to review', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage);
    await claimsPage.clickNext();
    await claimsPage.fillDescription(
      'D'.repeat(CLAIM_TEST_DATA.description.minimumLength)
    );

    await expect(claimsPage.locator('nextButton')).toBeEnabled();
    await claimsPage.clickNext();
    await claimsPage.expectReviewVisible();
  });

  test('wizard navigation preserves incident details and description', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    const description = CLAIM_TEST_DATA.description.valid;
    await fillValidStepOne(claimsPage, {
      location: 'L'.repeat(CLAIM_TEST_DATA.location.minimumLength),
    });
    await claimsPage.clickNext();
    await claimsPage.fillDescription(description);
    await claimsPage.clickNext();
    await claimsPage.expectReviewVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await claimsPage.expectDescriptionValue(description);
    await page.getByRole('button', { name: 'Back' }).click();

    await expect(claimsPage.locator('incidentLocationInput'))
      .toHaveValue('L'.repeat(CLAIM_TEST_DATA.location.minimumLength));
    await expect(claimsPage.locator('claimAmountInput'))
      .toHaveValue(String(CLAIM_TEST_DATA.amount.valid));
  });

  test('review shows the entered claim details', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage);
    await claimsPage.clickNext();
    await claimsPage.fillDescription(CLAIM_TEST_DATA.description.valid);
    await claimsPage.clickNext();

    await claimsPage.expectReviewVisible();
    await expect(page.getByText(CLAIM_TEST_DATA.location.valid)).toBeVisible();
    await expect(page.getByText(`$${CLAIM_TEST_DATA.amount.valid.toLocaleString('en-US')}.00`))
      .toBeVisible();
    await expect(page.getByText(CLAIM_TEST_DATA.description.valid)).toBeVisible();
  });

  test('server validation errors are shown on the review step', async ({ page }) => {
    const claimsPage = await loginAndOpenNewClaim(page);
    await fillValidStepOne(claimsPage);
    await claimsPage.clickNext();
    await claimsPage.fillDescription(CLAIM_TEST_DATA.description.valid);
    await claimsPage.clickNext();
    await page.route('**/api/claims', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 400,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          detail: 'Claim rejected for this test',
          fieldErrors: { description: 'Description rejected for this test' },
        }),
      });
    });

    await claimsPage.clickSubmitClaim();

    await expect(
      page.getByTestId('wizard-step-3').getByRole('alert')
    ).toContainText('Claim rejected for this test');
    await claimsPage.expectReviewVisible();
  });
});
