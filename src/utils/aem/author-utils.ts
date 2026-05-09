// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import {
  expect,
  type Frame,
  type FrameLocator,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test';

import { SelectorHealer } from '@ai/healers';
import { config } from '@config/index';
import { ensureDir, retry, sleep, timestamp } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

// ─── Selector strategy types ─────────────────────────────────────────────────

export interface LocatorStrategy {
  /** Human-readable label used in log messages. */
  label: string;
  /** CSS, XPath, or Playwright pseudo-class selector string. */
  selector: string;
}

export interface ResolveLocatorOptions {
  /** How long each individual strategy attempt may take (ms). Defaults to 4 000. */
  timeoutMs?: number;
  /** Passed to the AI healer when every strategy fails. */
  healIntent?: string;
  /** When true, throws immediately after strategies exhaust rather than trying AI healing. */
  skipHealing?: boolean;
}

// ─── AEM Coral UI selector constants ─────────────────────────────────────────

/** Selectors that indicate AEM / Coral is still loading. */
export const AEM_LOADING_SELECTORS: readonly string[] = [
  '[aria-busy="true"]',
  '.foundation-ui-wait',
  '.coral-Wait',
  '.coral3-Wait',
  '.granite-shell-loading',
  'coral-wait[size="L"]',
  '.cq-editor-loading',
];

/** Selectors that match an open Coral dialog. */
export const DIALOG_OPEN_SELECTORS: readonly string[] = [
  'coral-dialog[open]',
  '.coral-Dialog.is-open',
  '[role="dialog"][aria-hidden="false"]',
];

/** Selectors for Coral success / info toast notifications. */
export const SUCCESS_TOAST_SELECTORS: readonly string[] = [
  'coral-toast[variant="success"]',
  '.coral-Alert--success',
  '.foundation-ui-message[variant="success"]',
  '[role="status"]',
];

/** Sites Console sidebar / admin URLs used to confirm authenticated context. */
export const EDITOR_FRAME_SELECTORS: readonly string[] = [
  'iframe[name="ContentFrame"]',
  'iframe.page-iframe',
  'iframe#ContentFrame',
];

// ─── Locator resolution with AI self-healing fallback ─────────────────────────

/**
 * Tries each strategy in order and returns the first visible/attached locator.
 * When every strategy fails it delegates to `SelectorHealer` (requires AI to be
 * enabled via `AI_HEALING_ENABLED=true`).
 */
export async function resolveLocator(
  page: Page,
  strategies: LocatorStrategy[],
  intent: string,
  opts: ResolveLocatorOptions = {},
): Promise<Locator> {
  const log = createLogger({ module: 'resolveLocator', intent });
  const timeoutMs = opts.timeoutMs ?? 4_000;

  for (const strategy of strategies) {
    try {
      const locator = page.locator(strategy.selector).first();
      await locator.waitFor({ state: 'attached', timeout: timeoutMs });
      log.debug('Locator resolved', { label: strategy.label, selector: strategy.selector });
      return locator;
    } catch {
      log.debug('Strategy failed, trying next', { label: strategy.label });
    }
  }

  if (!opts.skipHealing) {
    log.warn('All strategies exhausted — attempting AI healing', { intent });
    const primarySelector = strategies[0]?.selector ?? intent;
    const healed = await SelectorHealer.tryWithHealing(page, primarySelector, intent);
    return healed;
  }

  throw new Error(
    `resolveLocator: no strategy matched for intent "${intent}". Tried: ${strategies
      .map((s) => s.label)
      .join(', ')}`,
  );
}

/**
 * Convenience wrapper: builds strategies from a flat list of CSS selectors and
 * calls `resolveLocator`.
 */
export async function resolveFromSelectors(
  page: Page,
  selectors: string[],
  intent: string,
  opts?: ResolveLocatorOptions,
): Promise<Locator> {
  return resolveLocator(
    page,
    selectors.map((s, i) => ({ label: `selector-${i}`, selector: s })),
    intent,
    opts,
  );
}

// ─── AEM loading / readiness waiters ─────────────────────────────────────────

/**
 * Waits until all known Coral loading spinners are hidden.
 * Soft-fails after `timeoutMs` to avoid blocking the entire test on transient
 * loading states that may not appear on every AEM version.
 */
export async function waitForAemLoading(
  page: Page,
  timeoutMs = config.timeouts.navigation,
): Promise<void> {
  const log = createLogger({ module: 'waitForAemLoading' });
  const combined = AEM_LOADING_SELECTORS.join(', ');
  await page
    .locator(combined)
    .first()
    .waitFor({ state: 'hidden', timeout: timeoutMs })
    .catch(() =>
      log.debug('Loading indicator hidden-wait timed out (may not have appeared)', {
        combined,
      }),
    );
  await sleep(150); // allow micro-animations to settle
}

/**
 * Waits for the page editor's Granite shell header to be present, confirming
 * the page editor is fully interactive.
 */
export async function waitForEditorReady(page: Page): Promise<void> {
  await waitForAemLoading(page);
  await page
    .locator(
      ['coral-shell', '.granite-shell', '#GlobalBar', '.cq-siteadmin-admin-childpages'].join(', '),
    )
    .first()
    .waitFor({ state: 'visible', timeout: config.timeouts.navigation });
}

// ─── Dialog helpers ───────────────────────────────────────────────────────────

/**
 * Waits for a Coral dialog to open and returns the dialog locator.
 * Throws when no dialog appears within `timeoutMs`.
 */
export async function waitForDialogOpen(
  page: Page,
  timeoutMs = config.timeouts.default,
): Promise<Locator> {
  const dialogSelector = DIALOG_OPEN_SELECTORS.join(', ');
  const dialog = page.locator(dialogSelector).first();
  await expect(dialog).toBeVisible({ timeout: timeoutMs });
  await waitForAemLoading(page, 5_000);
  return dialog;
}

/**
 * Waits until any open dialog has been dismissed.
 */
export async function waitForDialogClose(
  page: Page,
  timeoutMs = config.timeouts.default,
): Promise<void> {
  const dialogSelector = DIALOG_OPEN_SELECTORS.join(', ');
  await page
    .locator(dialogSelector)
    .first()
    .waitFor({ state: 'hidden', timeout: timeoutMs })
    .catch(() => undefined); // dialog may have been dismissed before we start watching
  await sleep(300);
}

// ─── Toast / notification helpers ────────────────────────────────────────────

/**
 * Waits for a Coral success toast to appear and optionally verifies its text.
 */
export async function waitForSuccessToast(
  page: Page,
  expectedText?: string | RegExp,
  timeoutMs = config.timeouts.expect,
): Promise<void> {
  const toastSelector = SUCCESS_TOAST_SELECTORS.join(', ');
  const toast = page.locator(toastSelector).first();
  await expect(toast).toBeVisible({ timeout: timeoutMs });
  if (expectedText) {
    await expect(toast).toContainText(expectedText);
  }
  await toast.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => undefined);
}

// ─── Screenshot capture ───────────────────────────────────────────────────────

/**
 * Captures a full-page screenshot into `reports/screenshots/aem-author/`.
 * When `testInfo` is provided the screenshot is also attached to the Allure /
 * Playwright report.
 */
export async function captureAuthorScreenshot(
  page: Page,
  name: string,
  testInfo?: TestInfo,
): Promise<string> {
  const dir = path.resolve(process.cwd(), 'reports/screenshots/aem-author');
  ensureDir(dir);
  const filePath = path.join(dir, `${name}-${timestamp()}.png`);
  const buffer = await page
    .screenshot({ path: filePath, fullPage: true })
    .catch(() => Buffer.from(''));
  createLogger({ module: 'captureAuthorScreenshot' }).info('Screenshot captured', { filePath });
  if (testInfo && buffer.length) {
    await testInfo.attach(`${name}.png`, { body: buffer, contentType: 'image/png' });
  }
  return filePath;
}

// ─── Frame helpers ────────────────────────────────────────────────────────────

/**
 * Returns the inner content `Frame` used by the AEM Page Editor, or `null`
 * when the editor is using a non-frame approach (Touch UI without iframe).
 */
export async function getEditorFrame(page: Page): Promise<Frame | null> {
  for (const sel of EDITOR_FRAME_SELECTORS) {
    const frameLocator: FrameLocator = page.frameLocator(sel);
    try {
      // frameLocator.owner() returns the iframe element handle; count() avoids element handles.
      const count = await page.locator(sel).count();
      if (count === 0) continue;
      const frames = page.frames();
      const matched = frames.find((f) => {
        const url = f.url();
        return url !== 'about:blank' && url !== '';
      });
      if (matched) return matched;
    } catch {
      // frame not accessible yet
    }
    void frameLocator; // suppress unused variable lint for the FrameLocator import usage
  }
  return null;
}

// ─── Retry wrapper customised for AEM actions ─────────────────────────────────

export interface AemRetryOptions {
  maxAttempts?: number;
  delayMs?: number;
  description?: string;
  screenshotOnFail?: boolean;
  page?: Page;
}

/**
 * Wraps `retry` with optional screenshot-on-failure and AEM-specific defaults.
 */
export async function aemRetry<T>(
  fn: (attempt: number) => Promise<T>,
  opts: AemRetryOptions = {},
): Promise<T> {
  const log = createLogger({ module: 'aemRetry' });
  return retry(
    async (attempt) => {
      try {
        return await fn(attempt);
      } catch (error) {
        if (opts.screenshotOnFail && opts.page) {
          const name = `aem-retry-fail-${opts.description ?? 'op'}-attempt-${attempt}`;
          await captureAuthorScreenshot(opts.page, name).catch(() => undefined);
        }
        log.warn(`aemRetry failed for "${opts.description ?? 'operation'}"`, {
          attempt,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    },
    {
      maxAttempts: opts.maxAttempts ?? config.retry.maxRetries + 1,
      delayMs: opts.delayMs ?? config.retry.retryDelayMs,
      description: opts.description ?? 'AEM action',
    },
  );
}

// ─── Scroll helper ────────────────────────────────────────────────────────────

export async function scrollToLocator(locator: Locator, log: Logger): Promise<void> {
  await locator
    .scrollIntoViewIfNeeded({ timeout: config.timeouts.action })
    .catch(() =>
      log.debug('scrollIntoViewIfNeeded skipped (element may be in a scroll container)'),
    );
}

// ─── Comma-joined selector builder (used by component / dialog handlers) ──────

export function buildSelector(...selectors: string[]): string {
  return selectors.filter(Boolean).join(', ');
}
// AI Generated Code by Deloitte + Cursor (END)
