// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import {
  AnalyticsInterceptor,
  type AnalyticsHitCategory,
  type InterceptedAnalyticsRequest,
} from './analytics-interceptor';
import {
  adobeCtaPulseSchema,
  adobePageLoadBeaconSchema,
  mandatoryAdobeBindings,
  validateAgainstSchema,
} from './analytics-schema';
import {
  DataLayerValidator,
  type DataLayerEventExpectation,
  type DataLayerValidationFinding,
} from './datalayer-validator';

import type { AdobeParamMap } from './analytics-schema';
import type { Locator, Page } from '@playwright/test';
import type { ZodSchema, ZodTypeAny } from 'zod';

export interface AdobeBindingRule {
  /** Logical prop / eVar label — mapped through {@link mandatoryAdobeBindings } synonyms */
  beaconKey: string;
  matcher: ZodTypeAny;
}

export interface AnalyticsAgentOptions {
  logger?: Logger;
  interceptorOpts?: ConstructorParameters<typeof AnalyticsInterceptor>[0];
}

export interface PageLoadAdobeExpectations {
  /** Zod refinement pass on flattened beacon telemetry (AA image / QS style). */
  payloadSchema?: ZodSchema<AdobeParamMap>;
  /** Shortcut for mandatory bindings (props / eVars / context vars). */
  mandatoryBindings?: readonly AdobeBindingRule[];
  /** Minimal hit count heuristic — defaults to at least one `page_load` style classification. */
  minPageLoadHits?: number;
}

export interface ClicksAnalyticsSuiteOptions {
  /** Locator predicate for clickable inventory scan. Defaults to actionable buttons/links. */
  selector?: string;
  /** Cap traversal to guard against huge DOM trees. Defaults to 40. */
  maxElements?: number;
  /** Idle wait after clicks for slow tags. */
  settleMs?: number;
  timeoutPerInteractionMs?: number;
}

export interface AnalyticsValidationSuiteResult {
  ok: boolean;
  pageLoadAdobe?: AdobePageProbeResult;
  dataLayer?: DataLayerProbeResult;
  interaction?: InteractionProbeResult;
  failures: string[];
}

export interface AdobePageProbeResult {
  ok: boolean;
  sampleHit?: InterceptedAnalyticsRequest;
  issues: string[];
}

export interface DataLayerProbeResult {
  ok: boolean;
  findings: DataLayerValidationFinding[];
  summary: ReturnType<DataLayerValidator['summarise']>;
}

export interface InteractionProbeTrial {
  index: number;
  description: string;
  ok: boolean;
  beaconDelta?: number;
  freshDataLayerPushes?: number;
}

export interface InteractionProbeResult {
  ok: boolean;
  trials: InteractionProbeTrial[];
}

/**
 * Opinionated orchestration bridging network interception (`AnalyticsInterceptor`),
 * datalayer bookkeeping (`DataLayerValidator`), and schema coercion utilities.
 */
export class AnalyticsValidationAgent {
  private readonly interceptor: AnalyticsInterceptor;

  private readonly datalayer: DataLayerValidator;

  private readonly log: Logger;

  constructor(
    private readonly page: Page,
    opts: AnalyticsAgentOptions = {},
  ) {
    this.interceptor =
      opts.interceptorOpts === undefined
        ? new AnalyticsInterceptor()
        : new AnalyticsInterceptor(opts.interceptorOpts);
    this.log = opts.logger ?? createLogger({ module: 'AnalyticsValidationAgent' });
    this.datalayer = new DataLayerValidator(this.log.child({ submodule: 'DataLayerValidator' }));
  }

  async install(): Promise<void> {
    await this.datalayer.installInstrumentation(this.page);
    this.interceptor.attach(this.page);
    this.log.info('Analytics validation wiring installed.');
  }

  teardown(): void {
    this.interceptor.detach(this.page);
  }

  clearNetwork(): void {
    this.interceptor.clear();
  }

  /** Validate initial navigation + Adobe page-view style classification vs schema expectations. */
  async probePageLoadAnalytics(expect?: PageLoadAdobeExpectations): Promise<AdobePageProbeResult> {
    const issues: string[] = [];

    if (!config.analytics.enabled) {
      this.log.debug('Analytics capture disabled — skipping page load probe enforcement.');
      return { ok: true, sampleHit: undefined, issues };
    }

    const hits = this.interceptor.getHits();

    let pageLoads = hits.filter((h) => h.category === 'page_load');

    if (hits.length === 0) {
      issues.push('No analytics network hits intercepted after navigation.');
    }

    if (hits.length && pageLoads.length === 0) {
      issues.push(
        `No heuristic page_load beacons (${hits.map((h) => h.category).join(', ') || 'unknown'} only).`,
      );
      const edgeLoads = hits.filter((h) => h.category === 'edge_batch');
      if (edgeLoads.length) {
        pageLoads = edgeLoads;
      }
    }

    const minHits = Math.max(expect?.minPageLoadHits ?? 1, 1);
    if (pageLoads.length < minHits) {
      issues.push(`Expected ≥${minHits} page load hits — observed ${pageLoads.length}.`);
    }

    let sampleHit = [...pageLoads].pop();

    if (!sampleHit) {
      sampleHit = [...hits].pop();
    }

    if (sampleHit) {
      if (sampleHit.category === 'page_load') {
        const structural = validateAgainstSchema(adobePageLoadBeaconSchema, sampleHit.params);
        if (!structural.ok) {
          issues.push(...structural.errors);
        }
      }

      if (expect?.payloadSchema) {
        const payloadCheck = validateAgainstSchema(expect.payloadSchema, sampleHit.params);
        if (!payloadCheck.ok) issues.push(...payloadCheck.errors);
      }

      if (expect?.mandatoryBindings?.length) {
        const bindingMap = expect.mandatoryBindings.reduce<Record<string, ZodTypeAny>>(
          (acc, rule) => {
            acc[rule.beaconKey] = rule.matcher;
            return acc;
          },
          {},
        );
        const bindingOutcome = mandatoryAdobeBindings(sampleHit.params, bindingMap);
        if (!bindingOutcome.ok) issues.push(...bindingOutcome.errors);
      }
    }

    return { ok: issues.length === 0, sampleHit, issues };
  }

  /** Validates CTA / custom link pulses referencing Adobe `pe` markers or matching payload expectations. */
  async probeCustomLinkPulse(params?: {
    beaconSchema?: ZodSchema<AdobeParamMap>;
  }): Promise<AdobePageProbeResult> {
    const issues: string[] = [];

    if (!config.analytics.enabled) {
      return { ok: true, sampleHit: undefined, issues };
    }

    const candidates = this.interceptor.getHits().filter((h) => this.isCtaHit(h.category));

    if (!candidates.length) {
      issues.push('No CTA-ish analytics hits intercepted.');
      return { ok: false, sampleHit: undefined, issues };
    }

    const sampleHit = candidates[candidates.length - 1]!;

    const beaconSchemaCheck = validateAgainstSchema(
      params?.beaconSchema ?? adobeCtaPulseSchema,
      sampleHit.params,
    );

    if (!beaconSchemaCheck.ok) {
      issues.push(...beaconSchemaCheck.errors);
    }

    return { ok: issues.length === 0, sampleHit, issues };
  }

  async probeDataLayerEventsAsync(
    expectations: readonly DataLayerEventExpectation[],
  ): Promise<DataLayerProbeResult> {
    if (!expectations.length) {
      return {
        ok: true,
        findings: [],
        summary: this.datalayer.summarise([]),
      };
    }

    const captured = await this.datalayer.readCaptured(this.page);
    const findings = this.datalayer.evaluateExpectations(captured, expectations);
    const summary = this.datalayer.summarise(findings);
    return { ok: summary.ok, findings, summary };
  }

  /** Systematically exercise visible buttons / links validating analytics artefacts per interaction. */
  async probeClickableAnalytics(
    options: ClicksAnalyticsSuiteOptions = {},
  ): Promise<InteractionProbeResult> {
    if (!config.analytics.enabled) {
      return { ok: true, trials: [] };
    }

    const selector =
      options.selector ??
      [
        'button:not([disabled])',
        'a[href]:not([disabled])',
        '[role="button"]:not([aria-disabled="true"])',
      ].join(',');

    const inventory = this.page.locator(selector);
    const trials: InteractionProbeTrial[] = [];

    const max = Math.max(options.maxElements ?? 40, 1);
    const settleMs = options.settleMs ?? 650;
    const timeoutPer = options.timeoutPerInteractionMs ?? 7_500;

    for (let i = 0; i < max; i += 1) {
      const handle: Locator = inventory.nth(i);
      if ((await handle.count()) === 0) break;

      const visible = await handle.isVisible().catch(() => false);
      if (!visible) continue;

      const baseline = this.interceptor.getHits().length;
      const beforeDl = await this.datalayer.readCaptured(this.page);

      const description =
        ((await handle.getAttribute('data-analytics-label')) ??
          (await handle.getAttribute('aria-label')) ??
          (await handle.innerText().catch(() => ''))) ||
        `target-index-${i}`;

      try {
        await handle.click({ timeout: timeoutPer });
      } catch {
        trials.push({
          index: trials.length,
          description,
          ok: false,
          beaconDelta: 0,
          freshDataLayerPushes: 0,
        });
        continue;
      }

      await sleep(settleMs);

      const afterHits = this.interceptor.getHits();
      const beaconDelta = afterHits.length - baseline;

      const afterDl = await this.datalayer.readCaptured(this.page);
      const freshDl = afterDl.slice(beforeDl.length);

      const ok = beaconDelta > 0 || freshDl.length > 0;

      trials.push({
        index: trials.length,
        description: description.trim().slice(0, 280),
        ok,
        beaconDelta,
        freshDataLayerPushes: freshDl.length,
      });

      /** Stop if navigation ripped the execution context apart */
      await sleep(120);
      if (trials.length >= max) break;
    }

    const ok = trials.every((t) => t.ok);
    return { ok, trials };
  }

  /** Convenience wrapper producing composite structured logging payload. */
  async runPublishingSuite(inputs: {
    pageLoadAdobe?: PageLoadAdobeExpectations;
    dataLayerExpectations?: readonly DataLayerEventExpectation[];
    clickSweep?: boolean | ClicksAnalyticsSuiteOptions;
  }): Promise<AnalyticsValidationSuiteResult> {
    const failures: string[] = [];

    const pageLoadAdobe = inputs.pageLoadAdobe
      ? await this.probePageLoadAnalytics(inputs.pageLoadAdobe)
      : await this.probePageLoadAnalytics();

    if (!pageLoadAdobe.ok) {
      failures.push(...pageLoadAdobe.issues);
    }

    let dataLayer: DataLayerProbeResult | undefined;
    if (inputs.dataLayerExpectations?.length) {
      dataLayer = await this.probeDataLayerEventsAsync(inputs.dataLayerExpectations);
      if (!dataLayer.ok) failures.push(...dataLayer.summary.failures);
    }

    let interaction: InteractionProbeResult | undefined;

    const clickCfg = inputs.clickSweep;
    if (clickCfg) {
      interaction = await this.probeClickableAnalytics(
        typeof clickCfg === 'boolean' ? {} : clickCfg,
      );

      if (!interaction.ok)
        failures.push(
          ...interaction.trials.flatMap((t) =>
            !t.ok ? [`${t.description}: no beacon or datalayer push observed`] : [],
          ),
        );
    }

    const ok = failures.length === 0;

    const payload = { ok, pageLoadAdobe, dataLayer, interaction, failures };

    if (ok) {
      this.log.info('Publishing analytics suite PASSED.', {
        interactionTrials: interaction?.trials.length ?? 0,
      });
    } else {
      this.log.error('Publishing analytics suite FAILED.', { failures });
    }

    return payload;
  }

  interceptorHandle(): AnalyticsInterceptor {
    return this.interceptor;
  }

  datalayerHandle(): DataLayerValidator {
    return this.datalayer;
  }

  private isCtaHit(category: AnalyticsHitCategory): boolean {
    switch (category) {
      case 'custom_link':
      case 'download':
      case 'exit':
        return true;
      default:
        return false;
    }
  }
}

export async function attachAnalyticsValidationAgent(
  page: Page,
  opts?: AnalyticsAgentOptions,
): Promise<AnalyticsValidationAgent> {
  const agent = new AnalyticsValidationAgent(page, opts);
  await agent.install();
  return agent;
}

// AI Generated Code by Deloitte + Cursor (END)
