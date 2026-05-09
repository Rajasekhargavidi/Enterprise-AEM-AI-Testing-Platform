// AI Generated Code by Deloitte + Cursor (BEGIN)
import { config } from '@config/index';
import { createLogger } from '@utils/logger';

import type { BrowserContext, Page } from '@playwright/test';

const log = createLogger({ module: 'deloitte-preprod-access' });

/**
 * Hits Deloitte's preprod access-token HTML page so `*.deloitte.com` publishes (e.g. stage)
 * return 200 instead of gateway blocks. Safe no-op when `DELOITTE_PREPROD_ACCESS_TOKEN_URL` is unset.
 */
export async function ensureDeloittePreprodAccessCookie(page: Page): Promise<void> {
  const url = config.aem.deloittePreprodAccessTokenUrl.trim();
  if (!url) return;

  log.info('Applying Deloitte preprod access token (publish-tier cookie)');
  await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: config.timeouts.navigation,
  });
}

/** Same as {@link ensureDeloittePreprodAccessCookie} using a disposable page — use right after `browser.newContext`. */
export async function ensureDeloittePreprodAccessCookieOnContext(context: BrowserContext): Promise<void> {
  const url = config.aem.deloittePreprodAccessTokenUrl.trim();
  if (!url) return;

  const page = await context.newPage();
  try {
    await ensureDeloittePreprodAccessCookie(page);
  } finally {
    await page.close();
  }
}
// AI Generated Code by Deloitte + Cursor (END)
