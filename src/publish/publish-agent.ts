// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { ensureDeloittePreprodAccessCookie } from '@utils/deloitte-preprod-access';
import { createLogger } from '@utils/logger';

import {
  BrokenLinkValidator,
  type BrokenLinkReport,
  type BrokenLinkValidatorOptions,
} from './broken-link-validator';
import { ConsoleMonitor, type ConsoleMonitorReport } from './console-monitor';
import { COMMON_VIEWPORTS, RenderValidator, type RenderValidatorReport } from './render-validator';

import type { Page, Request, Response, TestInfo, ViewportSize } from '@playwright/test';
import type { Logger } from '@utils/logger';

export interface PublishValidationReport {
  validatedUrl: string;
  startedAt: string;
  finishedAt: string;
  navigation?: { ok: boolean; status?: number; timingMs?: number };
  console: Pick<
    ConsoleMonitorReport,
    'hasBlockingIssues' | 'consoleErrors' | 'consoleWarnings' | 'pageErrors' | 'failedRequests'
  >;
  links: Pick<BrokenLinkReport, 'totalChecked' | 'broken' | 'skipped' | 'durationMs'>;
  render: RenderValidatorReport;
  passed: boolean;
  failures: string[];
}

export interface PublishAgentValidateOptions {
  pathOrUrl: string;
  requiredSelectors?: readonly string[];
  validateLinks?: boolean;
  brokenLinkOpts?: BrokenLinkValidatorOptions;
  responsiveViewports?: Array<{ name: string; viewport: ViewportSize }>;
  screenshotPerViewport?: boolean;
  testInfo?: TestInfo;
  runResponsiveChecks?: boolean;
  /** When true, warnings count as defects. Default true on publish smoke. */
  treatConsoleWarningsAsBlocking?: boolean;
  gotoOptions?: NonNullable<Parameters<Page['goto']>[1]>;
}

export interface PublishValidationAgentCtorOptions {
  logger?: Logger;
  publishBaseUrl?: string;
  defaultBrokenLinkOpts?: BrokenLinkValidatorOptions;
}

function hasConsoleDefects(
  report: ConsoleMonitorReport,
  treatWarningsAsBlocking: boolean,
): boolean {
  const hard =
    report.consoleErrors.length > 0 ||
    report.pageErrors.length > 0 ||
    report.failedRequests.length > 0;
  if (hard) return true;
  return treatWarningsAsBlocking && report.consoleWarnings.length > 0;
}

/**
 * End-to-end orchestration for AEM / site publish validation.
 *
 * **Cross-browser:** pass a `page` from Chromium / Firefox / WebKit projects in `playwright.config.ts`.
 * **Mobile viewports:** customize `responsiveViewports` (defaults include desktop + tablet + mobile presets).
 */
export class PublishValidationAgent {
  private navigationTelemetryInstalled = false;
  private readonly renderValidator: RenderValidator;

  constructor(
    private readonly page: Page,
    options: PublishValidationAgentCtorOptions = {},
  ) {
    this.log = options.logger ?? createLogger({ module: 'PublishValidationAgent' });
    this.publishBaseUrl = options.publishBaseUrl ?? config.aem.publish.baseUrl;
    this.defaultBrokenLinkOpts = options.defaultBrokenLinkOpts;
    this.renderValidator = new RenderValidator({
      logger: this.log.child({ component: 'RenderValidator' }),
    });
    this.attachNavigationTelemetryOnce();
  }

  private readonly log: Logger;
  private readonly publishBaseUrl: string;
  private readonly defaultBrokenLinkOpts?: BrokenLinkValidatorOptions;

  private attachNavigationTelemetryOnce(): void {
    if (this.navigationTelemetryInstalled) return;
    this.navigationTelemetryInstalled = true;
    this.page.on('requestfailed', (req: Request) => {
      if (req.failure()?.errorText === 'net::ERR_ABORTED') return;
      this.log.debug('requestfailed', {
        url: req.url(),
        resourceType: req.resourceType(),
        error: req.failure()?.errorText,
      });
    });
  }

  resolvePublishedUrl(pathOrUrl: string): string {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    const base = this.publishBaseUrl.endsWith('/')
      ? this.publishBaseUrl
      : `${this.publishBaseUrl}/`;
    const rel = pathOrUrl.startsWith('/') ? pathOrUrl.slice(1) : pathOrUrl;
    return new URL(rel, base).toString();
  }

  async validate(options: PublishAgentValidateOptions): Promise<PublishValidationReport> {
    const startedAt = new Date().toISOString();
    const failures: string[] = [];
    const target = this.resolvePublishedUrl(options.pathOrUrl);
    const consoleStrict = options.treatConsoleWarningsAsBlocking ?? true;

    const monitor = new ConsoleMonitor(this.page, {
      treatWarningsAsBlocking: consoleStrict,
      logger: this.log.child({ component: 'ConsoleMonitor' }),
    });
    monitor.start();

    await ensureDeloittePreprodAccessCookie(this.page);

    const navStart = Date.now();
    const response: Response | null = await this.page.goto(target, {
      waitUntil: options.gotoOptions?.waitUntil ?? 'domcontentloaded',
      timeout: options.gotoOptions?.timeout ?? config.timeouts.navigation,
    });
    const timingMs = Date.now() - navStart;

    const renderReport = await this.renderValidator.validateAll(this.page, response, target, {
      requiredSelectors: options.requiredSelectors,
      screenshotPerViewport: options.screenshotPerViewport,
      testInfo: options.testInfo,
      runResponsiveChecks: options.runResponsiveChecks ?? true,
      viewports: options.responsiveViewports ?? [
        { name: 'desktop', viewport: COMMON_VIEWPORTS.desktop },
        { name: 'mobile', viewport: COMMON_VIEWPORTS.mobile },
        { name: 'tablet', viewport: COMMON_VIEWPORTS.tablet },
      ],
    });

    const linkValidator = new BrokenLinkValidator({
      ...this.defaultBrokenLinkOpts,
      ...options.brokenLinkOpts,
      logger: this.log.child({ component: 'BrokenLinkValidator' }),
    });

    const linkDigest: BrokenLinkReport =
      options.validateLinks === false
        ? {
            totalChecked: 0,
            broken: [],
            skipped: [],
            durationMs: 0,
          }
        : await linkValidator.validatePage(this.page);

    const consoleReport = monitor.finish();

    if (!response) failures.push('nav:null-response');
    if (renderReport.http && (!renderReport.http.ok || renderReport.http.status >= 400))
      failures.push(`http:${renderReport.http.status}`);
    if (!renderReport.rendering.bodyVisible) failures.push('render:no-body');

    renderReport.brokenImages.forEach((img) =>
      failures.push(`image:${encodeURIComponent(img.src.slice(0, 400))}`),
    );

    const mandateSelectors = Boolean(options.requiredSelectors?.length);
    renderReport.missingComponents
      .filter((m) => (mandateSelectors ? m.found === 0 : false))
      .forEach((m) => failures.push(`missing-component:${m.selector}`));

    if (options.validateLinks !== false && linkDigest.broken.length > 0) {
      linkDigest.broken.forEach((b) =>
        failures.push(`link:${encodeURIComponent(b.href.slice(0, 260))}:${b.reason ?? ''}`),
      );
    }

    const consoleDefective = hasConsoleDefects(consoleReport, consoleStrict);
    if (consoleDefective) failures.push('console:blocking');

    const passed = failures.length === 0;
    const finishedAt = new Date().toISOString();

    const reportPayload: PublishValidationReport = {
      validatedUrl: target,
      startedAt,
      finishedAt,
      navigation: {
        ok: Boolean(response?.ok()),
        status: response?.status(),
        timingMs,
      },
      console: {
        hasBlockingIssues: consoleDefective || consoleReport.hasBlockingIssues,
        consoleErrors: consoleReport.consoleErrors,
        consoleWarnings: consoleReport.consoleWarnings,
        pageErrors: consoleReport.pageErrors,
        failedRequests: consoleReport.failedRequests,
      },
      links: {
        totalChecked: linkDigest.totalChecked,
        broken: linkDigest.broken,
        skipped: linkDigest.skipped,
        durationMs: linkDigest.durationMs,
      },
      render: renderReport,
      passed,
      failures,
    };

    const logPayload = passed ? 'passed' : 'failed';
    this.log
      .child({ validatedUrl: target, status: logPayload })
      .info('PublishValidationAgent.complete', {
        failureCount: failures.length,
        navMs: timingMs,
        brokenLinks: linkDigest.broken.length,
      });

    return reportPayload;
  }
}

export function createPublishAgent(
  page: Page,
  ctor?: PublishValidationAgentCtorOptions,
): PublishValidationAgent {
  return new PublishValidationAgent(page, ctor);
}

// AI Generated Code by Deloitte + Cursor (END)
