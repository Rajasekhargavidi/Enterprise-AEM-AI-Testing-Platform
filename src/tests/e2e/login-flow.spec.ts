// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, test } from '@fixtures/test-fixtures';

test.describe('End-to-end login flow @regression', () => {
  test('successful login navigates to dashboard', async ({
    loginPage,
    dashboardPage,
    config,
    logger,
  }) => {
    logger.info('Navigating to login page');
    await loginPage.goto();

    logger.info('Submitting valid credentials');
    await loginPage.login(config.users.standard.email, config.users.standard.password);

    await dashboardPage.expectLoaded();
    await expect(dashboardPage.welcomeBanner).toBeVisible();
  });

  test('invalid credentials show error', async ({ loginPage }) => {
    await loginPage.goto();
    await loginPage.login('not-a-user@example.com', 'WrongPassword!1');
    await loginPage.expectLoginError(/invalid|incorrect|denied/i);
  });

  test('logout returns to login page', async ({ authenticatedPage, dashboardPage }) => {
    await dashboardPage.logout();
    await expect(authenticatedPage).toHaveURL(/\/login/);
  });
});
// AI Generated Code by Deloitte + Cursor (END)
