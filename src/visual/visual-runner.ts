// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

import { config } from '@config/index';
import { ensureDir, slugify, timestamp } from '@utils/helpers';
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'visual-runner' });

export interface VisualCompareOptions {
  threshold?: number;
  maxDiffPixelRatio?: number;
  fullPage?: boolean;
  mask?: Locator[];
  clip?: { x: number; y: number; width: number; height: number };
  animations?: 'disabled' | 'allow';
}

export class VisualRunner {
  static async comparePage(
    page: Page,
    name: string,
    opts: VisualCompareOptions = {},
    testInfo?: TestInfo,
  ): Promise<void> {
    const snapshotName = `${slugify(name)}.png`;
    log.info('Visual: comparing page snapshot', { snapshotName, fullPage: opts.fullPage });

    await page.waitForLoadState('networkidle');
    await page.evaluate(() => {
      const styles = document.createElement('style');
      styles.innerHTML = `*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }`;
      document.head.appendChild(styles);
    });

    await expect(page).toHaveScreenshot(snapshotName, {
      threshold: opts.threshold ?? config.visual.threshold,
      maxDiffPixelRatio: opts.maxDiffPixelRatio ?? 0.02,
      fullPage: opts.fullPage ?? true,
      mask: opts.mask,
      clip: opts.clip,
      animations: opts.animations ?? 'disabled',
      caret: 'hide',
    });

    if (testInfo) {
      await this.captureAndAttach(page, snapshotName, testInfo);
    }
  }

  static async compareElement(
    locator: Locator,
    name: string,
    opts: VisualCompareOptions = {},
    testInfo?: TestInfo,
  ): Promise<void> {
    const snapshotName = `${slugify(name)}.png`;
    log.info('Visual: comparing element snapshot', { snapshotName });

    await locator.scrollIntoViewIfNeeded();
    await expect(locator).toHaveScreenshot(snapshotName, {
      threshold: opts.threshold ?? config.visual.threshold,
      maxDiffPixelRatio: opts.maxDiffPixelRatio ?? 0.02,
      mask: opts.mask,
      animations: opts.animations ?? 'disabled',
      caret: 'hide',
    });

    if (testInfo) {
      await this.captureAndAttach(locator.page(), snapshotName, testInfo);
    }
  }

  private static async captureAndAttach(
    page: Page,
    name: string,
    testInfo: TestInfo,
  ): Promise<void> {
    const dir = path.resolve(process.cwd(), 'reports/screenshots', 'visual');
    ensureDir(dir);
    const file = path.join(dir, `${name.replace('.png', '')}-${timestamp()}.png`);
    const buffer = await page.screenshot({ fullPage: true });
    await testInfo.attach(`visual-${name}`, { body: buffer, contentType: 'image/png' });
    log.debug('Attached visual screenshot', { file });
  }
}
// AI Generated Code by Deloitte + Cursor (END)
