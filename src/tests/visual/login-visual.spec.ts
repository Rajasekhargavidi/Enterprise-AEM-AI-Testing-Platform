// AI Generated Code by Deloitte + Cursor (BEGIN)
import { test } from '@fixtures/test-fixtures';

test.describe('Visual: login page @visual', () => {
  test('login page matches baseline (full page)', async ({ loginPage, page, visual }, testInfo) => {
    await loginPage.goto();
    await page.waitForLoadState('networkidle');
    await visual.comparePage(page, 'login-page-full', { fullPage: true }, testInfo);
  });

  test('login form region matches baseline', async ({ loginPage, visual }, testInfo) => {
    await loginPage.goto();
    await visual.compareElement(
      loginPage.submitButton.locator('xpath=ancestor::form'),
      'login-form',
      {},
      testInfo,
    );
  });
});
// AI Generated Code by Deloitte + Cursor (END)
