import { test as base, expect } from '@playwright/test';
import {
  finalizeArtifactsForTest,
  setupArtifactsForTest,
} from './testArtifacts.js';

export const test = base.extend({
  captureTestArtifacts: [
    async ({ page, context }, use, testInfo) => {
      await setupArtifactsForTest(page, context, testInfo);
      try {
        await use();
      } finally {
        await finalizeArtifactsForTest(page, context, testInfo);
      }
    },
    { auto: true },
  ],
});

export { expect };
