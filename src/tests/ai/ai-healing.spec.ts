// AI Generated Code by Deloitte + Cursor (BEGIN)
import { SelectorHealer } from '@ai/index';
import { expect, test } from '@fixtures/test-fixtures';

test.describe('AI: selector self-healing @ai', () => {
  test('falls back gracefully when AI is disabled', async ({ page, config, logger }) => {
    test.skip(config.ai.enabled, 'AI is enabled — skipping disabled-fallback assertion');
    logger.info('Verifying AI healer no-ops when disabled');
    await page.setContent('<html><body><button id="real">Click</button></body></html>');
    const result = await SelectorHealer.heal(page, '#does-not-exist', 'click submit');
    expect(result.healed).toBe(false);
  });

  test('uses AI to propose a healed selector when enabled', async ({ page, config, logger }) => {
    test.skip(!config.ai.enabled, 'AI not enabled — skipping live healing test');

    logger.info('Setting up DOM with a misnamed selector');
    await page.setContent(`
      <html><body>
        <form>
          <button data-testid="checkout-submit">Submit</button>
        </form>
      </body></html>
    `);

    const locator = await SelectorHealer.tryWithHealing(
      page,
      '#submit-broken',
      'click the form submit button',
    );

    await expect(locator.first()).toBeVisible();
  });
});
// AI Generated Code by Deloitte + Cursor (END)
