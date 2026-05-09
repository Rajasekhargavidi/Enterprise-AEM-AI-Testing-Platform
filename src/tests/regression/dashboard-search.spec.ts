// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, test } from '@fixtures/test-fixtures';

test.describe('Dashboard - regression @regression', () => {
  test('user can perform a global search', async ({ authenticatedPage, dashboardPage, logger }) => {
    logger.info('Navigating to dashboard');
    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    await dashboardPage.search('integration tests');
    await expect(authenticatedPage).toHaveURL(/search|results|q=/i);
  });
});
// AI Generated Code by Deloitte + Cursor (END)
