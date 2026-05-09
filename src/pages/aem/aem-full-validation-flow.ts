// AI Generated Code by Deloitte + Cursor (BEGIN)

/**
 * AEM enterprise validation pipeline — fixed execution order:
 * 1. AEM author login (`assumeAuthorSession` skips)
 * 2–4. Create page • configure components • publish (AuthorAgent)
 * 5. Render validation (PublishValidationAgent)
 * 6. SEO (SeoAgent)
 * 7. Analytics (AnalyticsCollector)
 * 8. Accessibility (A11yRunner, default does not throw via failOnImpacts: [])
 * 9. Visual (VisualRunner)
 * 10. Reports (`reports/aem/` + optional publish digest / SEO bundle)
 */

import path from 'node:path';

import { A11yRunner } from '@accessibility/index';
import { AnalyticsCollector, AnalyticsValidator } from '@analytics/index';
import { config } from '@config/index';
import { PublishValidationAgent } from '@publish/publish-agent';
import { AEM_DEFAULT_METADATA_POLICY, type MetadataValidatorPolicy } from '@seo/metadata-validator';
import {
  AEM_DEFAULT_STRUCTURED_DATA_POLICY,
  type StructuredDataPolicy,
} from '@seo/schema-validator';
import { SeoAgent, type SeoAgentCtorOptions } from '@seo/seo-agent';
import { buildSeoCoverageBundle, writeSeoCoverageArtifacts } from '@seo/seo-reporter';
import { ensureDir, slugify, timestamp, writeJson } from '@utils/helpers';
import { createLogger } from '@utils/logger';
import { VisualRunner, type VisualCompareOptions } from '@visual/visual-runner';

import { AuthorAgent, type AuthoringFlowSpec, type AuthoringResult } from './author-agent';
import { AemLoginPage } from '../auth/aem-login.page';

import type { A11yScanOptions, A11yScanResult } from '@accessibility/index';
import type { AnalyticsEvent } from '@analytics/collectors/analytics-collector';
import type { ExpectedEvent } from '@analytics/index';
import type { ValidationResult } from '@analytics/validators/analytics-validator';
import type { Page, TestInfo } from '@playwright/test';
import type { PublishAgentValidateOptions, PublishValidationReport } from '@publish/publish-agent';
import type { SeoPageAuditRecord, SeoReporterOptions } from '@seo/seo-reporter';

const log = createLogger({ module: 'aem-full-validation-flow' });

const DEFAULT_ANALYTICS: ExpectedEvent[] = [{ eventName: /page_view|page\b|\/b\/ss\/|demdex/i }];

export interface AemFullValidationFlowOptions {
  assumeAuthorSession?: boolean;
  authoring: AuthoringFlowSpec;
  publishValidation?: Omit<PublishAgentValidateOptions, 'pathOrUrl'>;
  seo?: {
    skip?: boolean;
    harvestSitemap?: boolean;
    agentCtor?: SeoAgentCtorOptions;
    metadataPolicy?: MetadataValidatorPolicy;
    structuredPolicy?: StructuredDataPolicy;
  };
  analytics?: {
    skip?: boolean;
    expectations?: ExpectedEvent[];
    reloadPublish?: boolean;
  };
  accessibility?: {
    skip?: boolean;
    softFail?: boolean;
    scanOpts?: A11yScanOptions;
  };
  visual?: {
    skip?: boolean;
    snapshotSlug?: string;
    compareOpts?: VisualCompareOptions;
    softFail?: boolean;
  };
  reports?: {
    skip?: boolean;
    directory?: string;
    includePublishDigest?: boolean;
    includeSeoBundle?: boolean | SeoReporterOptions;
  };
}

export interface AemLifecycleFlowArtifacts {
  publishUrl: string;
  authoringResult: AuthoringResult;
  publishValidation: PublishValidationReport;
  seoAudit?: SeoPageAuditRecord;
  seoBundleArtifacts?: { jsonPath: string; markdownPath: string };
  analyticsOutcome?: {
    matchedAggregate: boolean;
    validations: ValidationResult[];
    capturedEvents: AnalyticsEvent[];
  };
  accessibilityOutcome?: { scan?: A11yScanResult; suppressedError?: string };
  visualOutcome?: { snapshotSlug: string; suppressedError?: string; skippedReason?: string };
  lifecycleManifestPath: string;
  publishDigestPath?: string;
}

export async function runAemFullValidationFlow(
  page: Page,
  opts: AemFullValidationFlowOptions,
  testInfo?: TestInfo,
): Promise<AemLifecycleFlowArtifacts> {
  if (opts.authoring.publish !== true) {
    throw new Error('[AEM lifecycle] authoring.publish must be true.');
  }

  if (opts.assumeAuthorSession) {
    log.info('[1/10] Assume author shell — skipping login');
  } else {
    log.info('[1/10] AEM author login');
    await new AemLoginPage(page).login({ environment: 'author' });
  }

  log.info('[2-4/10] Authoring — create • components • publish');
  const authoringResult = await new AuthorAgent(page, undefined, log).runAuthoringFlow(
    opts.authoring,
    testInfo,
  );

  const publishUrl = authoringResult.publishUrl;
  if (!publishUrl) {
    throw new Error('[AEM lifecycle] publishUrl missing.');
  }

  log.info('[5/10] Publish rendering validation');
  const publisher = new PublishValidationAgent(page, {
    publishBaseUrl: config.aem.publish.baseUrl,
    logger: log.child({ component: 'PublishValidationAgent' }),
  });
  const publishValidation = await publisher.validate({
    ...(opts.publishValidation ?? {}),
    pathOrUrl: publishUrl,
  });

  let seoAudit: SeoPageAuditRecord | undefined;
  if (!opts.seo?.skip) {
    log.info('[6/10] SEO validation');
    const seoAgent = new SeoAgent(page, {
      ...(opts.seo?.agentCtor ?? {}),
      logger: log.child({ component: 'SeoAgent' }),
    });
    seoAudit = await seoAgent.validateUrl(publishUrl, {
      harvestSitemap: opts.seo?.harvestSitemap ?? false,
      metadataPolicy: opts.seo?.metadataPolicy ?? AEM_DEFAULT_METADATA_POLICY,
      structuredPolicy: opts.seo?.structuredPolicy ?? AEM_DEFAULT_STRUCTURED_DATA_POLICY,
    });
  } else {
    log.warn('[6/10] SEO skipped');
  }

  let analyticsOutcome: AemLifecycleFlowArtifacts['analyticsOutcome'];
  const analyticsPrefs = opts.analytics ?? {};
  if (!(analyticsPrefs.skip ?? false)) {
    log.info('[7/10] Analytics validation');
    const collector = new AnalyticsCollector();
    collector.attach(page);
    if ((analyticsPrefs.reloadPublish ?? true) === true) {
      await page.goto(publishUrl, {
        waitUntil: 'load',
        timeout: config.timeouts.navigation,
      });
    } else {
      await page.waitForLoadState('load').catch(() => undefined);
    }
    collector.detach(page);

    const events = collector.getEvents();
    const rules =
      analyticsPrefs.expectations && analyticsPrefs.expectations.length > 0
        ? analyticsPrefs.expectations
        : DEFAULT_ANALYTICS;

    const validations = rules.map((rule) => AnalyticsValidator.expectEvent(events, rule));

    analyticsOutcome = {
      matchedAggregate: validations.every((row) => row.matched),
      validations,
      capturedEvents: events,
    };
  } else {
    log.warn('[7/10] Analytics skipped');
  }

  let accessibilityOutcome: AemLifecycleFlowArtifacts['accessibilityOutcome'];
  const axePrefs = opts.accessibility ?? {};
  if (!(axePrefs.skip ?? false)) {
    log.info('[8/10] Accessibility validation');
    const axeOpts =
      axePrefs.scanOpts ??
      ({
        tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
        failOnImpacts: [],
        attachToReport: Boolean(testInfo),
      } as A11yScanOptions);

    try {
      accessibilityOutcome = { scan: await A11yRunner.scan(page, axeOpts, testInfo) };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!(axePrefs.softFail ?? false)) {
        throw err;
      }
      accessibilityOutcome = { suppressedError: message };
    }
  } else {
    log.warn('[8/10] Accessibility skipped');
  }

  const vizSlug = opts.visual?.snapshotSlug ?? slugify(opts.authoring.page.pageTitle);
  let visualOutcome: AemLifecycleFlowArtifacts['visualOutcome'];

  if (opts.visual?.skip) {
    visualOutcome = { snapshotSlug: vizSlug, skippedReason: 'visual.skip' };
    log.warn('[9/10] Visual validation skipped');
  } else {
    log.info('[9/10] Visual validation');
    try {
      await VisualRunner.comparePage(
        page,
        vizSlug,
        {
          ...(opts.visual?.compareOpts ?? {}),
          fullPage: opts.visual?.compareOpts?.fullPage ?? true,
        },
        testInfo,
      );
      visualOutcome = { snapshotSlug: vizSlug };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      if (!(opts.visual?.softFail ?? false)) {
        throw err;
      }
      visualOutcome = { snapshotSlug: vizSlug, suppressedError: detail };
    }
  }

  const reportDir = path.resolve(process.cwd(), opts.reports?.directory ?? 'reports/aem');
  ensureDir(reportDir);

  let lifecycleManifestPath = '';
  let publishDigestPath: string | undefined;
  let seoBundleArtifacts: AemLifecycleFlowArtifacts['seoBundleArtifacts'];

  if (!opts.reports?.skip) {
    log.info('[10/10] Generate lifecycle reports');
    if (opts.reports?.includePublishDigest) {
      publishDigestPath = path.join(reportDir, `publish-validation-${timestamp()}.json`);
      writeJson(publishDigestPath, publishValidation);
    }

    if (seoAudit && opts.reports?.includeSeoBundle) {
      const bundle = buildSeoCoverageBundle(
        [publishUrl],
        [seoAudit],
        {
          metadata: opts.seo?.metadataPolicy ?? AEM_DEFAULT_METADATA_POLICY,
          structured: opts.seo?.structuredPolicy ?? AEM_DEFAULT_STRUCTURED_DATA_POLICY,
        },
        undefined,
      );
      const seoOpts =
        typeof opts.reports.includeSeoBundle === 'boolean'
          ? { outDir: reportDir }
          : { ...opts.reports.includeSeoBundle, outDir: reportDir };
      seoBundleArtifacts = writeSeoCoverageArtifacts(bundle, seoOpts);
    }

    lifecycleManifestPath = path.join(reportDir, `lifecycle-manifest-${timestamp()}.json`);
    writeJson(lifecycleManifestPath, {
      workflowSchema: 1,
      generatedAtIso: new Date().toISOString(),
      publishUrl,
      orderedPipeline: {
        loginBypassed: Boolean(opts.assumeAuthorSession),
        authoringPath: authoringResult.pagePath,
        renderPassed: publishValidation.passed,
        seoErrorCount: seoAudit
          ? seoAudit.consolidatedIssues.filter((i) => i.severity === 'error').length
          : null,
        analyticsMatchedAll: analyticsOutcome?.matchedAggregate ?? null,
        accessibilityScan: accessibilityOutcome?.scan
          ? accessibilityOutcome.scan.violations.length
          : (accessibilityOutcome?.suppressedError ??
            ((axePrefs.skip ?? false) ? 'skipped' : 'unavailable')),
        visualNotes:
          visualOutcome?.skippedReason ?? visualOutcome?.suppressedError ?? `snapshot:${vizSlug}`,
      },
      publishFailuresSample: publishValidation.failures.slice(0, 50),
      analyticsValidations: analyticsOutcome?.validations ?? [],
    });
  } else {
    log.warn('[10/10] Report artefacts skipped via reports.skip');
  }

  log.info('AEM lifecycle orchestration finished', {
    publishUrl,
    lifecycleManifestPath: lifecycleManifestPath || '(none)',
    publishDigestPath,
  });

  return {
    publishUrl,
    authoringResult,
    publishValidation,
    seoAudit,
    seoBundleArtifacts,
    analyticsOutcome,
    accessibilityOutcome,
    visualOutcome:
      visualOutcome ??
      ({
        snapshotSlug: vizSlug,
        skippedReason: 'unknown',
      } satisfies AemLifecycleFlowArtifacts['visualOutcome']),
    lifecycleManifestPath,
    publishDigestPath,
  };
}

// AI Generated Code by Deloitte + Cursor (END)
