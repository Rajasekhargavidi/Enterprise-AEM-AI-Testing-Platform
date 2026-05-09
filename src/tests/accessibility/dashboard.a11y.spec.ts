// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, test } from '@fixtures/test-fixtures';

test.describe('Accessibility: dashboard @a11y', () => {
  test('dashboard has no critical/serious violations', async ({
    authenticatedPage,
    dashboardPage,
    a11y,
    logger,
  }, testInfo) => {
    await dashboardPage.goto();
    await dashboardPage.expectLoaded();

    logger.info('Running axe scan');
    const result = await a11y.scan(
      authenticatedPage,
      {
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
        failOnImpacts: ['critical', 'serious'],
      },
      testInfo,
    );

    expect(result.violations.filter((v) => v.impact === 'critical')).toHaveLength(0);
  });

  test('login page has accessible form labels', async ({ loginPage, page, a11y }, testInfo) => {
    await loginPage.goto();
    const result = await a11y.scan(
      page,
      {
        tags: ['wcag2a', 'wcag2aa'],
        failOnImpacts: ['critical'],
      },
      testInfo,
    );
    expect(result.violations.filter((v) => v.id === 'label')).toHaveLength(0);
  });
});
// AI Generated Code by Deloitte + Cursor (END)
