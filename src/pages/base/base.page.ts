// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { expect, type Locator, type Page, type Response } from '@playwright/test';

import { config } from '@config/index';
import { ensureDir, retry, timestamp } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

export abstract class BasePage {
  readonly page: Page;
  protected readonly log: Logger;
  abstract readonly path: string;

  constructor(page: Page) {
    this.page = page;
    this.log = createLogger({ module: this.constructor.name });
  }

  get url(): string {
    return new URL(this.path, config.baseUrl).toString();
  }

  async goto(opts: { waitForSelector?: string } = {}): Promise<Response | null> {
    this.log.info(`Navigating to ${this.url}`);
    const response = await this.page.goto(this.url, {
      waitUntil: 'domcontentloaded',
      timeout: config.timeouts.navigation,
    });
    if (opts.waitForSelector) {
      await this.page.locator(opts.waitForSelector).waitFor({ state: 'visible' });
    }
    return response;
  }

  async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('networkidle', { timeout: config.timeouts.navigation });
  }

  async title(): Promise<string> {
    return this.page.title();
  }

  async clickResilient(locator: Locator, description = 'element'): Promise<void> {
    await retry(
      async () => {
        await locator.scrollIntoViewIfNeeded();
        await locator.waitFor({ state: 'visible', timeout: config.timeouts.action });
        await locator.click({ timeout: config.timeouts.action });
      },
      { maxAttempts: 3, delayMs: 500, description: `click ${description}` },
    );
  }

  async fillResilient(locator: Locator, value: string, description = 'field'): Promise<void> {
    await retry(
      async () => {
        await locator.waitFor({ state: 'visible', timeout: config.timeouts.action });
        await locator.fill(value);
        await expect(locator).toHaveValue(value);
      },
      { maxAttempts: 3, delayMs: 500, description: `fill ${description}` },
    );
  }

  async screenshot(name: string): Promise<string> {
    const dir = path.resolve(process.cwd(), 'reports/screenshots');
    ensureDir(dir);
    const filePath = path.join(dir, `${name}-${timestamp()}.png`);
    await this.page.screenshot({ path: filePath, fullPage: true });
    this.log.info(`Saved screenshot`, { filePath });
    return filePath;
  }

  async expectUrlContains(fragment: string): Promise<void> {
    await expect(this.page).toHaveURL(
      new RegExp(fragment.replace(/[/\-\\^$*+?.()|[\]{}]/g, '\\$&')),
    );
  }

  async expectVisible(locator: Locator): Promise<void> {
    await expect(locator).toBeVisible({ timeout: config.timeouts.expect });
  }

  async expectHidden(locator: Locator): Promise<void> {
    await expect(locator).toBeHidden({ timeout: config.timeouts.expect });
  }
}
// AI Generated Code by Deloitte + Cursor (END)
