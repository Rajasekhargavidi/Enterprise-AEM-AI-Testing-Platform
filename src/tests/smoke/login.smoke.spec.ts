// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, test } from '@fixtures/test-fixtures';

test.describe('Login - smoke @smoke', () => {
  test('renders login form @smoke', async ({ loginPage, logger }) => {
    logger.info('Validating login form rendering');
    await loginPage.goto();
    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeEnabled();
  });

  test('rejects empty submission @smoke', async ({ loginPage, page }) => {
    await loginPage.goto();
    await loginPage.submitButton.click();
    await expect(page).toHaveURL(/\/login/);
  });
});
// AI Generated Code by Deloitte + Cursor (END)
