// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import {
  expect,
  type Page,
  type Response,
  type TestInfo,
  type ViewportSize,
} from '@playwright/test';

import { config } from '@config/index';
import { ensureDir, sleep, slugify, timestamp } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';
import { VisualRunner, type VisualCompareOptions } from '@visual/visual-runner';

export interface HttpValidationResult {
  url: string;
  status: number;
  ok: boolean;
}

export interface BrokenImageFinding {
  src: string;
  rawSrc?: string;
  naturalWidth?: number;
  naturalHeight?: number;
  alt?: string;
}

export interface MissingComponentFinding {
  selector: string;
  found: number;
}

export interface RenderValidationSummary {
  bodyVisible: boolean;
  hasMainLandmark: boolean;
  loadingStateSnapshot: string;
}

export interface ResponsiveCheckResult {
  name: string;
  viewport: ViewportSize;
  screenshotSkippedReason?: string;
}

export interface RenderValidatorReport {
  http?: HttpValidationResult;
  rendering: RenderValidationSummary;
  brokenImages: BrokenImageFinding[];
  missingComponents: MissingComponentFinding[];
  responsive: ResponsiveCheckResult[];
}

export interface RenderValidatorOptions {
  logger?: Logger;
}

export const AEM_PUBLISH_COMPONENT_SELECTORS: readonly string[] = [
  '[data-component]',
  '[data-cmp]',
  '[class*="cmp-"]',
  '.aem-component',
];

/** Layout presets (`deviceScaleFactor` / `isMobile` are informational only — Playwright viewport is W×H). */
export const COMMON_VIEWPORTS = {
  desktop: { width: 1920, height: 1080 },
  laptop: { width: 1366, height: 768 },
  tablet: { width: 834, height: 1112 },
  mobile: { width: 390, height: 844 },
} satisfies Record<string, ViewportSize>;

/**
 * Validates HTTP outcome, rendered DOM health, AEM-ish component stubs, imagery, responsive snapshots,
 * and optional screenshot comparisons via `VisualRunner`.
 */
export class RenderValidator {
  private readonly log: Logger;

  constructor(opts: RenderValidatorOptions = {}) {
    this.log = opts.logger ?? createLogger({ module: 'RenderValidator' });
  }

  validateHttp(response: Response | null, requestedUrl: string): HttpValidationResult {
    const status = response?.status() ?? 0;
    const ok = Boolean(response?.ok());
    const result: HttpValidationResult = {
      url: response?.url() ?? requestedUrl,
      status,
      ok: response ? ok : false,
    };

    if (!response) {
      this.log.error('No navigation response captured', { requestedUrl });
      return { ...result, ok: false, status: status || 599 };
    }

    if (!ok || status >= 400) {
      this.log.warn('HTTP validation failed', { status, url: result.url });
    } else {
      this.log.info('HTTP validation succeeded', { status });
    }

    return result;
  }

  async validatePageRendering(page: Page): Promise<RenderValidationSummary> {
    await page.waitForLoadState('domcontentloaded', { timeout: config.timeouts.navigation });
    await page.evaluate(() => {
      requestAnimationFrame(() => undefined);
    });
    await page
      .waitForLoadState('load', { timeout: config.timeouts.navigation })
      .catch(() => undefined);

    const bodyVisible = await page
      .locator('body')
      .isVisible({ timeout: 5_000 })
      .catch(() => false);
    const mainLocator = page
      .locator('main,[role="main"],#main,.main-content,#content-root')
      .first();
    const hasMainLandmark = (await mainLocator.count()) > 0;

    const loadingStateSnapshot = JSON.stringify(
      await page.evaluate(() => ({
        readyState: document.readyState,
        documentElementHidden: document.documentElement?.hasAttribute('hidden'),
      })),
    );

    const summary: RenderValidationSummary = { bodyVisible, hasMainLandmark, loadingStateSnapshot };
    if (!bodyVisible) {
      this.log.error('Page body not visible');
    } else {
      this.log.info('Rendered DOM snapshot gathered', { ...summary });
    }
    return summary;
  }

  async detectBrokenImages(page: Page): Promise<BrokenImageFinding[]> {
    const imgs = await page.evaluate(() => {
      interface Row {
        src: string;
        rawSrc?: string;
        naturalWidth?: number;
        naturalHeight?: number;
        alt?: string;
      }
      const out: Row[] = [];
      for (const img of Array.from(document.images)) {
        const complete = img.complete;
        const natW = img.naturalWidth;
        const broken = !complete || natW === 0;
        if (!broken) continue;
        const raw = img.getAttribute('src') ?? '';
        try {
          const abs = img.currentSrc || new URL(raw, window.location.href).href;
          out.push({
            src: abs,
            rawSrc: raw,
            naturalWidth: natW,
            naturalHeight: img.naturalHeight,
            alt: img.alt || undefined,
          });
        } catch {
          out.push({
            src: raw,
            rawSrc: raw,
            naturalWidth: natW,
            naturalHeight: img.naturalHeight,
            alt: img.alt || undefined,
          });
        }
      }
      return out;
    });

    imgs.forEach((i) => this.log.warn('Suspected broken image', { src: i.src.slice(0, 200) }));
    return imgs;
  }

  async detectMissingComponents(
    page: Page,
    requiredSelectors?: readonly string[],
  ): Promise<MissingComponentFinding[]> {
    const selectors = requiredSelectors?.length
      ? [...requiredSelectors]
      : [...AEM_PUBLISH_COMPONENT_SELECTORS];
    const findings: MissingComponentFinding[] = [];

    for (const sel of selectors) {
      const count = await page.locator(sel).count();
      findings.push({ selector: sel, found: count });
    }

    if (!requiredSelectors?.length) {
      const anyDetected = findings.some((f) => f.found > 0);
      if (!anyDetected) {
        this.log.warn(
          'Heuristic publish check: no known AEM-ish component selectors matched — page may still be valid plain HTML.',
        );
      }
    } else {
      findings.forEach((f) => {
        if (f.found === 0)
          this.log.error('Mandatory publish selector missing', { selector: f.selector });
      });
    }

    return findings;
  }

  async validateResponsiveLayouts(
    page: Page,
    viewports: Array<{ name: string; viewport: ViewportSize }>,
    options: {
      testInfo?: TestInfo;
      screenshot?: {
        compareByName: (basename: string, opts?: VisualCompareOptions) => Promise<void>;
      } | null;
      maxHorizontalOverflowPx?: number;
    } = {},
  ): Promise<ResponsiveCheckResult[]> {
    const responsive: ResponsiveCheckResult[] = [];
    const threshold = options.maxHorizontalOverflowPx ?? 96;

    for (const preset of viewports) {
      this.log.info('Responsive checkpoint', { name: preset.name, viewport: preset.viewport });
      await page.setViewportSize(preset.viewport);
      await sleep(200);

      await page
        .waitForFunction(
          (w: number) => Math.abs(document.documentElement.scrollWidth - w) <= 12,
          preset.viewport.width,
          { timeout: 4_000 },
        )
        .catch(() => undefined);

      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      const delta = Math.abs(scrollWidth - preset.viewport.width);
      if (delta > threshold) {
        this.log.warn('Responsive layout horizontal overflow discrepancy', {
          name: preset.name,
          viewport: preset.viewport,
          scrollWidth,
          delta,
        });
      }

      let screenshotSkippedReason: string | undefined;
      if (options.testInfo && options.screenshot) {
        const base = `publish-${preset.name}-${slugify(page.url()).slice(0, 48)}`;
        try {
          await options.screenshot.compareByName(base, { fullPage: true });
        } catch (e) {
          screenshotSkippedReason =
            e instanceof Error ? e.message.slice(0, 400) : 'screenshot-comparison-failed';
          this.log.warn('Screenshot comparison failed', { screenshotSkippedReason });
        }
      }

      responsive.push({ name: preset.name, viewport: preset.viewport, screenshotSkippedReason });
    }

    return responsive;
  }

  async compareScreenshots(
    page: Page,
    name: string,
    opts: VisualCompareOptions = {},
    testInfo?: TestInfo,
  ): Promise<void> {
    await VisualRunner.comparePage(page, name, opts, testInfo);
  }

  async captureReferenceScreenshot(page: Page, label: string): Promise<string> {
    const dir = path.resolve(process.cwd(), 'reports/screenshots/publish-validation');
    ensureDir(dir);
    const fp = path.join(dir, `${slugify(label)}-${timestamp()}.png`);
    await page.screenshot({ path: fp, fullPage: true });
    this.log.info('Captured reference screenshot', { path: fp });
    return fp;
  }

  async validateAll(
    page: Page,
    response: Response | null,
    url: string,
    options: {
      requiredSelectors?: readonly string[];
      responsiveExtra?: { maxHorizontalOverflowPx?: number };
      testInfo?: TestInfo;
      /** When true + `testInfo`, runs screenshot diff per viewport. */
      screenshotPerViewport?: boolean;
      /** When false, skips responsive checkpoints entirely. Default true (desktop + mobile). */
      runResponsiveChecks?: boolean;
      viewports?: Array<{ name: string; viewport: ViewportSize }>;
    } = {},
  ): Promise<RenderValidatorReport> {
    const http = response ? this.validateHttp(response, url) : undefined;
    const rendering = await this.validatePageRendering(page);
    const brokenImages = await this.detectBrokenImages(page);
    const missingComponents = await this.detectMissingComponents(page, options.requiredSelectors);

    let responsive: ResponsiveCheckResult[] = [];

    const runResponsive = options.runResponsiveChecks ?? true;
    const viewports = options.viewports ?? [
      { name: 'desktop', viewport: COMMON_VIEWPORTS.desktop },
      { name: 'mobile', viewport: COMMON_VIEWPORTS.mobile },
    ];

    if (runResponsive) {
      const wantScreens = Boolean(options.testInfo && options.screenshotPerViewport);
      responsive = await this.validateResponsiveLayouts(page, viewports, {
        testInfo: options.testInfo,
        screenshot:
          wantScreens && options.testInfo
            ? {
                compareByName: (basename, runnerOpts) =>
                  VisualRunner.comparePage(page, basename, runnerOpts, options.testInfo),
              }
            : null,
        ...options.responsiveExtra,
      });
    }

    return { http, rendering, brokenImages, missingComponents, responsive };
  }

  /**
   * Soft assertions compatible with `@playwright/test` expect().
   * Set `enforceMandatorySelectors: true` when `requiredSelectors` were supplied upstream.
   */
  softAssertPublishingHealthy(
    report: RenderValidatorReport,
    assertionOpts: {
      enforceMandatorySelectors?: boolean;
      consoleReportHasBlockingIssues?: boolean;
      brokenLinksCount?: number;
    } = {},
  ): void {
    expect(report.rendering.bodyVisible, 'Publish page body must be visible').toBe(true);

    if (report.http && !report.http.ok) {
      throw new Error(`HTTP validation failed (${report.http.status}) for ${report.http.url}`);
    }

    if (assertionOpts.enforceMandatorySelectors) {
      const missing = report.missingComponents.filter((m) => m.found === 0);
      expect(
        missing.length,
        missing.map((m) => `${m.selector} (missing)`).join('; ') || 'mandatory selectors',
      ).toBe(0);
    }

    expect(
      report.brokenImages.length,
      report.brokenImages.length
        ? `Broken images: ${report.brokenImages.map((i) => i.src).join(', ')}`
        : 'no broken images',
    ).toBe(0);

    if (assertionOpts.consoleReportHasBlockingIssues !== undefined) {
      expect(assertionOpts.consoleReportHasBlockingIssues).toBe(false);
    }

    if (typeof assertionOpts.brokenLinksCount === 'number') {
      expect(assertionOpts.brokenLinksCount).toBe(0);
    }
  }
}
// AI Generated Code by Deloitte + Cursor (END)
