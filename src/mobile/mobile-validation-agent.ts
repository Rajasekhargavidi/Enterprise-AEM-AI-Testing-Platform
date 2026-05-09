// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import {
  A11yRunner,
  type A11yScanOptions,
  type A11yScanResult,
  type ImpactLevel,
} from '@accessibility/index';
import { config } from '@config/index';
import { mobileDeviceManager, type MobileDeviceCategory } from '@mobile/device-manager';
import {
  MobileAnalyticsValidator,
  type MobileAnalyticsValidationOutcome,
} from '@mobile/mobile-analytics-validator';
import {
  MobileReportGenerator,
  type MobileValidationDeviceArtifact,
  type MobileValidationReportBundle,
} from '@mobile/mobile-report-generator';
import { ResponsiveValidator, type ResponsiveValidationReport } from '@mobile/responsive-validator';
import { SeoAgent } from '@seo/seo-agent';
import { ensureDir, sleep, slugify, timestamp } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';
import { VisualRunner, type VisualCompareOptions } from '@visual/visual-runner';

import type { ExpectedEvent } from '@analytics/index';
import type { Browser, Page } from '@playwright/test';
import type { SeoPageAuditRecord } from '@seo/seo-reporter';

export interface MobileValidationSuiteOptions {
  url: string;
  /** Registry id (see {@link MOBILE_DEVICE_REGISTRY}). */
  deviceId: string;
  gotoOptions?: NonNullable<Parameters<Page['goto']>[1]>;
  skipResponsive?: boolean;
  skipTouch?: boolean;
  skipNavigationChecks?: boolean;
  skipAnalytics?: boolean;
  analyticsExpectations?: ExpectedEvent[];
  mobileAnalyticsReload?: boolean;
  skipAccessibility?: boolean;
  a11yOptions?: A11yScanOptions;
  /** When set, violations at these axe impacts fail the suite. Default serious+critical. */
  a11yBlockingImpacts?: readonly ImpactLevel[];
  skipSeo?: boolean;
  seoPublishBaseUrl?: string;
  captureScreenshots?: boolean;
  /** Optional Playwright screenshot comparison baseline (same project baselines folder rules apply). */
  visualComparison?:
    | false
    | {
        slug: string;
        compareOpts?: VisualCompareOptions;
      };
}

export interface MobileValidationSuiteResult {
  deviceId: string;
  deviceLabel: string;
  deviceCategory: MobileDeviceCategory;
  url: string;
  startedAt: string;
  finishedAt: string;
  overallPassed: boolean;
  failures: string[];
  responsive?: ResponsiveValidationReport;
  touchInteractionIssues: string[];
  navigationIssues: string[];
  analytics?: MobileAnalyticsValidationOutcome;
  accessibility?: A11yScanResult;
  seo?: SeoPageAuditRecord;
  screenshots: string[];
  visualCompared: boolean;
}

export interface MobileCrossDeviceOptions {
  deviceIds?: readonly string[];
  /** Cap concurrent device workers (separate BrowserContexts). Default 3. */
  parallelConcurrency?: number;
  suite?: Omit<MobileValidationSuiteOptions, 'url' | 'deviceId'>;
  report?: { outDir?: string; writeMarkdownSummary?: boolean };
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  const workers = Math.max(1, Math.min(concurrency, items.length));

  const worker = async (start: number): Promise<void> => {
    for (let i = start; i < items.length; i += workers) {
      results[i] = await fn(items[i], i);
    }
  };

  await Promise.all(Array.from({ length: workers }, (_, w) => worker(w)));
  return results;
}

/**
 * Autonomous mobile validation entrypoint for AEM publish pages (Playwright device emulation).
 *
 * Use {@link MobileDeviceManager} (or `browser.newContext(deviceManager.getContextOptions(id))`) so
 * `Page` carries the correct viewport / UA / touch flags before constructing this agent.
 */
export class MobileValidationAgent {
  private readonly log: Logger;
  private readonly responsiveValidator: ResponsiveValidator;
  private readonly analyticsValidator: MobileAnalyticsValidator;

  constructor(
    private readonly page: Page,
    opts: { logger?: Logger } = {},
  ) {
    this.log = opts.logger ?? createLogger({ module: 'MobileValidationAgent' });
    this.responsiveValidator = new ResponsiveValidator({
      logger: this.log.child({ component: 'ResponsiveValidator' }),
    });
    this.analyticsValidator = new MobileAnalyticsValidator({
      logger: this.log.child({ component: 'MobileAnalyticsValidator' }),
    });
  }

  /** Full mobile validation pass for a single emulated device + URL. */
  async runSuite(options: MobileValidationSuiteOptions): Promise<MobileValidationSuiteResult> {
    const startedAt = new Date().toISOString();
    const failures: string[] = [];
    const screenshots: string[] = [];
    let visualCompared = false;

    const def = mobileDeviceManager.resolve(options.deviceId);

    await this.page.goto(options.url, {
      waitUntil: options.gotoOptions?.waitUntil ?? 'domcontentloaded',
      timeout: options.gotoOptions?.timeout ?? config.timeouts.navigation,
      ...options.gotoOptions,
    });

    let responsive: ResponsiveValidationReport | undefined;
    if (!options.skipResponsive) {
      responsive = await this.responsiveValidator.validate(this.page);
      if (!responsive.passed) {
        failures.push(...responsive.issues);
      }
    }

    const touchInteractionIssues = options.skipTouch
      ? []
      : await this.runTouchInteractionSmoke(this.page);
    if (touchInteractionIssues.length) failures.push(...touchInteractionIssues);

    const navigationIssues = options.skipNavigationChecks
      ? []
      : await this.runMobileNavigationChecks(this.page);
    if (navigationIssues.length) failures.push(...navigationIssues);

    let analytics:
      | Awaited<ReturnType<MobileAnalyticsValidator['validateExpectations']>>
      | undefined;
    if (!options.skipAnalytics) {
      const expectations =
        (options.analyticsExpectations?.length ?? 0) > 0
          ? options.analyticsExpectations!
          : MobileAnalyticsValidator.defaultExpectations();
      analytics = await this.analyticsValidator.validateExpectations(this.page, expectations, {
        reloadAfterAttach: options.mobileAnalyticsReload ?? true,
      });
      if (!analytics.matchedAggregate) {
        failures.push('Analytics expectations not satisfied on mobile emulation.');
      }
    }

    let accessibility: A11yScanResult | undefined;
    if (!options.skipAccessibility) {
      const scan = await A11yRunner.scan(this.page, options.a11yOptions ?? {}, undefined);
      accessibility = scan;
      const blocking = options.a11yBlockingImpacts ?? (['serious', 'critical'] as const);
      const bad = scan.violations.filter(
        (v) => v.impact && blocking.includes(v.impact as ImpactLevel),
      );
      if (bad.length > 0) {
        failures.push(
          `Accessibility: ${bad.length} axe violations at impacts ${blocking.join(', ')}.`,
        );
      }
    }

    let seo: SeoPageAuditRecord | undefined;
    if (!options.skipSeo) {
      const seoAgent = new SeoAgent(this.page, {
        publishBaseUrl: options.seoPublishBaseUrl ?? config.aem.publish.baseUrl,
        logger: this.log.child({ component: 'SeoAgent-mobile' }),
      });
      seo = await seoAgent.validateUrl(options.url, { harvestSitemap: false });
      const seoErrors = seo.consolidatedIssues.filter((i) => i.severity === 'error').length;
      if (seoErrors > 0) {
        failures.push(`SEO consolidated errors: ${seoErrors}`);
      }
    }

    if (options.captureScreenshots) {
      const shot = await this.captureDeviceScreenshot(this.page, def.id, options.url);
      screenshots.push(shot);
    }

    if (options.visualComparison) {
      await VisualRunner.comparePage(
        this.page,
        `mobile-${def.id}-${options.visualComparison.slug}`,
        options.visualComparison.compareOpts ?? {},
        undefined,
      );
      visualCompared = true;
    }

    const finishedAt = new Date().toISOString();
    const overallPassed = failures.length === 0;

    this.log.info('Mobile validation suite complete', {
      deviceId: def.id,
      url: options.url,
      overallPassed,
    });

    return {
      deviceId: def.id,
      deviceLabel: def.label,
      deviceCategory: def.category,
      url: options.url,
      startedAt,
      finishedAt,
      overallPassed,
      failures,
      responsive,
      touchInteractionIssues,
      navigationIssues,
      analytics,
      accessibility,
      seo,
      screenshots,
      visualCompared,
    };
  }

  /**
   * Runs {@link runSuite} across many device emulations (fresh `BrowserContext` per device×URL).
   * Writes {@link MobileValidationReportBundle} artifacts via {@link MobileReportGenerator}.
   */
  static async validateAcrossDevices(
    browser: Browser,
    urls: string | readonly string[],
    opts: MobileCrossDeviceOptions = {},
  ): Promise<{ bundle: MobileValidationReportBundle; jsonPath: string; markdownPath?: string }> {
    const logger = createLogger({ module: 'MobileValidationAgent-cross-device' });
    const urlList = typeof urls === 'string' ? [urls] : [...urls];

    const deviceIds = opts.deviceIds?.length
      ? [...opts.deviceIds]
      : [...mobileDeviceManager.list().map((d) => d.id)];

    type Job = { url: string; deviceId: string };
    const jobs: Job[] = [];
    for (const url of urlList) {
      for (const deviceId of deviceIds) {
        jobs.push({ url, deviceId });
      }
    }

    const concurrencyRaw = Number.parseInt(
      process.env.MOBILE_VALIDATION_PARALLEL_CONCURRENCY ?? '',
      10,
    );
    const defaultConc = Number.isFinite(concurrencyRaw) && concurrencyRaw > 0 ? concurrencyRaw : 3;
    const concurrency = Math.max(1, opts.parallelConcurrency ?? defaultConc);

    const startedWall = new Date().toISOString();

    const deviceRows = await mapWithConcurrency(jobs, concurrency, async (job) => {
      const preset = mobileDeviceManager.resolve(job.deviceId);
      const context = await browser.newContext({
        ...preset.contextOptions,
        ignoreHTTPSErrors: true,
        acceptDownloads: true,
      });
      const page = await context.newPage();
      try {
        const agent = new MobileValidationAgent(page, { logger });
        return await agent.runSuite({
          url: job.url,
          deviceId: job.deviceId,
          ...opts.suite,
        });
      } finally {
        await page.close().catch(() => undefined);
        await context.close().catch(() => undefined);
      }
    });

    const bundle: MobileValidationReportBundle = MobileValidationAgent.toReportBundle(deviceRows, {
      generatedAtIso: startedWall,
      parallelWorkers: concurrency,
    });

    const gen = new MobileReportGenerator(logger);
    const paths = gen.writeArtifacts(bundle, {
      outDir: opts.report?.outDir,
      writeMarkdownSummary: opts.report?.writeMarkdownSummary,
    });

    return { bundle, jsonPath: paths.jsonPath, markdownPath: paths.markdownPath };
  }

  static toReportBundle(
    rows: MobileValidationSuiteResult[],
    meta: { generatedAtIso: string; parallelWorkers?: number },
  ): MobileValidationReportBundle {
    const devices: MobileValidationDeviceArtifact[] = rows.map((r) =>
      MobileValidationAgent.suiteResultToArtifact(r),
    );
    const aggregatePassed = devices.every((d) => d.overallPassed);
    return {
      schema: 'mobile-validation-report@1',
      generatedAtIso: meta.generatedAtIso,
      parallelWorkers: meta.parallelWorkers,
      devices,
      aggregatePassed,
    };
  }

  private static suiteResultToArtifact(
    r: MobileValidationSuiteResult,
  ): MobileValidationDeviceArtifact {
    const seoSignals: Record<string, unknown> | undefined = r.seo
      ? {
          title: r.seo.metadataSlice.title,
          canonicalCount: r.seo.metadataSlice.canonicalHrefs.length,
          structuredSnippetCount: r.seo.structuredSnippets.length,
          errorSignals: r.seo.consolidatedIssues.filter((i) => i.severity === 'error').length,
          warningSignals: r.seo.consolidatedIssues.filter((i) => i.severity === 'warn').length,
        }
      : undefined;

    return {
      deviceId: r.deviceId,
      deviceLabel: r.deviceLabel,
      deviceCategory: r.deviceCategory,
      url: r.url,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
      overallPassed: r.overallPassed,
      screenshots: r.screenshots,
      failures: r.failures,
      responsiveIssues: r.responsive?.issues ?? [],
      touchInteractionIssues: r.touchInteractionIssues,
      navigationIssues: r.navigationIssues,
      analyticsMatched: r.analytics?.matchedAggregate,
      analyticsDetail: r.analytics?.validations ?? [],
      accessibilityViolationCount: r.accessibility?.violations.length,
      seoSignals,
      visualCompared: r.visualCompared,
    };
  }

  /** Tap sanity on nav / chrome controls to ensure touch pipeline works. */
  private async runTouchInteractionSmoke(page: Page): Promise<string[]> {
    const issues: string[] = [];
    const toggles = page.locator(
      '[aria-label*="menu" i], button[aria-expanded], [data-testid*="menu" i], .cmp-navigation__mobile-menu-toggle',
    );
    const toggleCount = await toggles.count();
    if (toggleCount > 0) {
      try {
        await toggles.first().tap({ timeout: config.timeouts.action });
        await sleep(400);
      } catch (e) {
        issues.push(`Mobile menu toggle tap failed: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

    const link = page.locator('header a[href], nav a[href], [role="navigation"] a[href]').first();
    if ((await link.count()) === 0) {
      issues.push('Touch smoke: no header/nav link candidates for tap.');
      return issues;
    }

    try {
      await link.tap({ timeout: config.timeouts.action });
    } catch (e) {
      issues.push(
        `Touch smoke: first nav link tap failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    }

    return issues;
  }

  private async runMobileNavigationChecks(page: Page): Promise<string[]> {
    const issues: string[] = [];
    if ((await page.locator('main, [role="main"]').count()) === 0) {
      issues.push('Mobile nav: missing <main> / role=main landmark.');
    }
    if ((await page.locator('nav, [role="navigation"]').count()) === 0) {
      issues.push(
        'Mobile nav: missing <nav> / role=navigation (verify pattern for this template).',
      );
    }
    await page
      .evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      .catch(() => undefined);
    await sleep(250);
    const footerLinks = page.locator('footer a[href]');
    if ((await footerLinks.count()) === 0) {
      issues.push('Mobile nav: no footer links detected after scroll-to-bottom.');
    }
    return issues;
  }

  private async captureDeviceScreenshot(
    page: Page,
    deviceId: string,
    url: string,
  ): Promise<string> {
    const dir = path.resolve(process.cwd(), 'reports/mobile/screenshots');
    ensureDir(dir);
    const file = path.join(dir, `${deviceId}-${slugify(url)}-${timestamp()}.png`);
    await page.screenshot({ path: file, fullPage: true });
    return file;
  }
}

// AI Generated Code by Deloitte + Cursor (END)
