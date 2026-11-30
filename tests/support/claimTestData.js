export const CLAIM_TEST_DATA = Object.freeze({
  amount: Object.freeze({
    minimum: 0.01,
    maximum: 1_000_000,
    zero: 0,
    valid: 1200,
  }),
  location: Object.freeze({
    minimumLength: 5,
    maximumLength: 200,
    valid: 'Sydney CBD',
  }),
  description: Object.freeze({
    minimumLength: 10,
    maximumLength: 1000,
    valid: 'This is a valid claim description for Playwright checks.',
  }),
});

export const CLAIM_STATUS = Object.freeze({
  submitted: 'SUBMITTED',
  underReview: 'UNDER_REVIEW',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  closed: 'CLOSED',
});

export function incidentDateFromToday(daysOffset) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}
