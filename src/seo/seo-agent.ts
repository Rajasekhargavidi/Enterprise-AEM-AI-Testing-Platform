// AI Generated Code by Deloitte + Cursor (BEGIN)

import { aiClient, type ChatMessage } from '@ai/clients/openai-client';
import { config } from '@config/index';
import { ConsoleMonitor } from '@publish/console-monitor';
import { createLogger, type Logger } from '@utils/logger';

import { AEM_DEFAULT_METADATA_POLICY, validatePageMetadata } from './metadata-validator';
import {
  AEM_DEFAULT_STRUCTURED_DATA_POLICY,
  validatePageStructuredSchemas,
} from './schema-validator';
import {
  buildSeoCoverageBundle,
  writeSeoCoverageArtifacts,
  type SeoCoverageBundle,
  type SeoPageAuditRecord,
  type SeoReporterArtifacts,
  type SeoReporterOptions,
} from './seo-reporter';
import { auditPageSitemapLinkage, harvestSitemapInventory } from './sitemap-validator';

import type { MetadataValidatorPolicy, SeoIssue } from './metadata-validator';
import type { StructuredDataPolicy } from './schema-validator';
import type { SitemapHarvestOptions } from './sitemap-validator';
import type { BrowserContext, Page, Response } from '@playwright/test';
import type { ConsoleIssue, ConsoleMonitorReport } from '@publish/console-monitor';

/** Console messages that resemble SEO crawler / Lighthouse / AEM SEO telemetry */
export const DEFAULT_SEO_CONSOLE_RX =
  /(seo|canonical|hreflang|sitemap|schema\.org|structured data|\bog:|\btw:|twitter:card|noindex|nofollow|duplicate title|meta description|open graph|rss feed|alternate href|snippet|CLS|INP|LCP|breadcrumb)/i;

export interface SeoAgentCtorOptions {
  publishBaseUrl?: string;

  logger?: Logger;
}

export interface SeoCrawlValidateOptions {
  seeds: readonly string[] | string;

  maxDepth?: number;

  maxPages?: number;

  sameOriginOnly?: boolean;

  seoConsolePatterns?: RegExp;

  treatConsoleWarningsAsBlocking?: boolean;

  gotoOptions?: NonNullable<Parameters<Page['goto']>[1]>;

  metadataPolicy?: MetadataValidatorPolicy;

  structuredPolicy?: StructuredDataPolicy;

  harvestSitemap?: boolean;

  sitemapHarvest?: SitemapHarvestOptions;

  aiRecommendations?: boolean;

  writeArtifacts?: boolean | SeoReporterOptions;
}

export interface SeoCrawlOutcome {
  bundle: SeoCoverageBundle;

  artifacts?: SeoReporterArtifacts;
}

/** Harvest sitemap inventories using framework API request context */

function requestHarness(
  ctx: BrowserContext,
): NonNullable<Parameters<typeof harvestSitemapInventory>[0]> {
  return ctx.request;
}

/** Orchestrates Playwright-backed SEO validation for AEM publish tiers */

export class SeoAgent {
  private readonly log: Logger;

  private readonly publishBaseUrl: string;

  constructor(
    private readonly page: Page,

    ctor: SeoAgentCtorOptions = {},
  ) {
    this.log = ctor.logger ?? createLogger({ module: 'SeoAgent' });

    this.publishBaseUrl = ctor.publishBaseUrl ?? config.aem.publish.baseUrl;
  }

  resolvePublishedUrl(pathOrUrl: string): string {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

    const base = this.publishBaseUrl.endsWith('/')
      ? this.publishBaseUrl
      : `${this.publishBaseUrl}/`;

    const rel = pathOrUrl.startsWith('/') ? pathOrUrl.slice(1) : pathOrUrl;

    return new URL(rel, base).toString();
  }

  async crawlValidate(opts: SeoCrawlValidateOptions): Promise<SeoCrawlOutcome> {
    const metaPolicy = opts.metadataPolicy ?? AEM_DEFAULT_METADATA_POLICY;

    const structuredPolicy = opts.structuredPolicy ?? AEM_DEFAULT_STRUCTURED_DATA_POLICY;

    const maxDepth = opts.maxDepth ?? 2;

    const maxPages = opts.maxPages ?? 40;

    const sameOriginOnly = opts.sameOriginOnly ?? true;

    const rx = opts.seoConsolePatterns ?? DEFAULT_SEO_CONSOLE_RX;

    const seeds = typeof opts.seeds === 'string' ? [opts.seeds] : [...opts.seeds];

    const seedList = seeds.map((s) => this.resolvePublishedUrl(s));

    const ctx = this.page.context();

    const origin = seedList.length
      ? new URL(seedList[0]!).origin
      : new URL(this.publishBaseUrl).origin;

    const harvested = opts.harvestSitemap
      ? await harvestSitemapInventory(requestHarness(ctx), origin, {
          ...opts.sitemapHarvest,

          extraSeeds: opts.sitemapHarvest?.extraSeeds,
        })
      : null;

    const queue = seedList.map((url) => ({ url, depth: 0 as number }));

    const visited = new Set<string>();

    let pages: SeoPageAuditRecord[] = [];

    while (queue.length && pages.length < maxPages) {
      const job = queue.shift();

      if (!job) break;

      const normKey = normalizeVisitKey(job.url);

      if (visited.has(normKey)) continue;

      visited.add(normKey);

      if (sameOriginOnly && !job.url.startsWith(origin)) continue;

      const row = await this.auditSingleUrl(job.url, {
        depth: job.depth,

        rx,

        harvest: harvested,

        metaPolicy,

        structuredPolicy,

        gotoOpts: opts.gotoOptions,

        warnStrictConsole: opts.treatConsoleWarningsAsBlocking ?? true,
      });

      pages.push(row);

      if (job.depth < maxDepth) {
        const anchors = await this.collectInternalAnchors(origin, job.url);

        for (const next of anchors) {
          if (!visited.has(normalizeVisitKey(next)))
            queue.push({ url: next, depth: job.depth + 1 });
        }
      }
    }

    pages = mergeDuplicateTitleSignals(pages);

    let aiBrief: Record<string, unknown> | undefined;

    if (opts.aiRecommendations) aiBrief = await synthesizeSeoBrief(pages);

    const bundle = buildSeoCoverageBundle(
      seedList,

      pages,

      { metadata: metaPolicy, structured: structuredPolicy },

      aiBrief,
    );

    let artifacts: SeoReporterArtifacts | undefined;

    if (opts.writeArtifacts)
      artifacts = writeSeoCoverageArtifacts(bundle, {
        ...(opts.writeArtifacts === true ? {} : opts.writeArtifacts),
      });

    this.log.info('SeoAgent.crawlValidate complete', {
      pagesAudited: pages.length,

      crawlDepthHint: `${maxDepth}`,

      harvestedSitemap: Boolean(harvested),

      aiBrief: Boolean(aiBrief),
    });

    return { bundle, artifacts };
  }

  /** Non-recursive verification for one publish URL */

  async validateUrl(
    pathOrUrl: string,
    subset?: Partial<SeoCrawlValidateOptions>,
  ): Promise<SeoPageAuditRecord> {
    const ctx = this.page.context();

    const resolved = this.resolvePublishedUrl(pathOrUrl);

    const originUrl = new URL(resolved);

    const harvested = subset?.harvestSitemap
      ? await harvestSitemapInventory(requestHarness(ctx), originUrl.origin, {
          ...subset.sitemapHarvest,
        })
      : null;

    return this.auditSingleUrl(resolved, {
      depth: 0,

      rx: subset?.seoConsolePatterns ?? DEFAULT_SEO_CONSOLE_RX,

      harvest: harvested,

      metaPolicy: subset?.metadataPolicy ?? AEM_DEFAULT_METADATA_POLICY,

      structuredPolicy: subset?.structuredPolicy ?? AEM_DEFAULT_STRUCTURED_DATA_POLICY,

      gotoOpts: subset?.gotoOptions,

      warnStrictConsole: subset?.treatConsoleWarningsAsBlocking ?? true,
    });
  }

  private async auditSingleUrl(
    targetUrl: string,

    toolkit: {
      depth: number;

      rx: RegExp;

      harvest: Awaited<ReturnType<typeof harvestSitemapInventory>> | null;

      metaPolicy: MetadataValidatorPolicy;

      structuredPolicy: StructuredDataPolicy;

      gotoOpts?: NonNullable<Parameters<Page['goto']>[1]>;

      warnStrictConsole: boolean;
    },
  ): Promise<SeoPageAuditRecord> {
    const monitor = new ConsoleMonitor(this.page, {
      treatWarningsAsBlocking: toolkit.warnStrictConsole,

      ignoreMessagePatterns: [],

      logger: this.log.child({ component: 'seo-console-monitor' }),
    });

    monitor.start();

    let response: Response | null = null;

    try {
      response = await this.page.goto(targetUrl, {
        waitUntil: toolkit.gotoOpts?.waitUntil ?? 'domcontentloaded',

        timeout: toolkit.gotoOpts?.timeout ?? config.timeouts.navigation,
      });
    } catch {
      response = null;
    }

    const consoleReport = monitor.finish();

    const consoleSignals = pickSeoConsoleSignals(consoleReport, toolkit.rx);

    const metaOutcome = await validatePageMetadata(this.page, toolkit.metaPolicy);

    const schemaOutcome = await validatePageStructuredSchemas(this.page, toolkit.structuredPolicy);

    const consoleIssues = consoleSignals.reduce<SeoIssue[]>((acc, sig) => {
      acc.push(...consoleIssueAdapter(sig));

      return acc;
    }, []);

    const linkage = toolkit.harvest
      ? auditPageSitemapLinkage({
          pageCanonical: metaOutcome.slice.canonicalHrefs[0],

          headSitemapHints: metaOutcome.slice.headerSitemapHints,

          harvestIssues: toolkit.harvest.issues,

          harvestUrls: toolkit.harvest.flattenedUrls,

          harvestSeeds: toolkit.harvest.sitemapSeeds,

          harvestCapped: toolkit.harvest.capped,
        })
      : [];

    const aggregated = [
      ...metaOutcome.issues,
      ...schemaOutcome.issues,
      ...consoleIssues,
      ...linkage,
    ];

    return {
      url: targetUrl,

      fetchedAtIso: new Date().toISOString(),

      depth: toolkit.depth,

      navigation: {
        ok: Boolean(response?.ok()),

        httpStatus: response?.status(),
      },

      metadataSlice: metaOutcome.slice,

      structuredSnippets: schemaOutcome.snippets,

      consolidatedIssues: aggregated,

      seoConsoleSignals: consoleSignals,

      buckets: {
        metadata: metaOutcome.issues,

        structured: schemaOutcome.issues,

        console: consoleIssues,

        sitemap: linkage,
      },
    };
  }

  private async collectInternalAnchors(
    originPrefix: string,
    pageUrlNow: string,
  ): Promise<string[]> {
    try {
      const locator = this.page.locator('a[href]');

      const tally = Math.min(await locator.count(), 750);

      const pool = new Set<string>();

      for (let offset = 0; offset < tally; offset += 1) {
        const locatorSlice = locator.nth(offset);

        const anchorValue = ((await locatorSlice.getAttribute('href')) ?? '').trim();

        if (
          !anchorValue ||
          anchorValue.startsWith('#') ||
          /^javascript:/i.test(anchorValue) ||
          anchorValue.startsWith('mailto:') ||
          anchorValue.startsWith('tel:')
        )
          continue;

        try {
          const rewritten = new URL(anchorValue, pageUrlNow);

          rewritten.hash = '';

          if (rewritten.href.startsWith(originPrefix)) pool.add(rewritten.href);
        } catch {
          /** malformed href discarded */
        }
      }

      return [...pool];
    } catch (err) {
      this.log.debug('Internal anchor scrape failed', {
        detail: `${err}`,

        pageUrlNow,
      });

      return [];
    }
  }
}

export async function crawlSeoSurface(
  page: Page,
  opts: SeoCrawlValidateOptions,
): Promise<SeoCrawlOutcome> {
  const agentFactory = new SeoAgent(page);

  return agentFactory.crawlValidate(opts);
}

function normalizeVisitKey(urlCandidate: string): string {
  try {
    const normalized = new URL(urlCandidate);

    normalized.hash = '';

    /** Strip trailing slash for dedupe except bare origin */

    if (normalized.pathname.length > 1 && normalized.pathname.endsWith('/'))
      normalized.pathname = normalized.pathname.slice(0, -1);

    return `${normalized.origin}${normalized.pathname}`;
  } catch {
    return urlCandidate;
  }
}

function mergeDuplicateTitleSignals(rows: readonly SeoPageAuditRecord[]): SeoPageAuditRecord[] {
  const locator = collectDuplicateTitles(rows);

  if (!locator.size) return [...rows];

  return rows.map((row, index) => {
    const injections = locator.get(index);

    if (!injections?.length) return row;

    return {
      ...row,

      consolidatedIssues: [...row.consolidatedIssues, ...injections],

      buckets: {
        ...row.buckets,

        aggregate: injections,
      },
    };
  });
}

function collectDuplicateTitles(rows: readonly SeoPageAuditRecord[]): Map<number, SeoIssue[]> {
  const groups = new Map<string, number[]>();

  rows.forEach((row, index) => {
    const canon = row.metadataSlice.title?.trim().toLowerCase();

    if (!canon?.length) return;

    const bucket = groups.get(canon) ?? [];

    bucket.push(index);

    groups.set(canon, bucket);
  });

  const fallout = new Map<number, SeoIssue[]>();

  groups.forEach((hits) => {
    if (hits.length < 2) return;

    const notice: SeoIssue = {
      severity: 'warn',

      code: 'aggregate:duplicate-title',

      message: `Title duplicates surfaced across sampled crawl (${hits.length}) — reconcile AEM blueprint metadata inheritance.`,
    };

    hits.forEach((idx) => {
      const stash = fallout.get(idx) ?? [];

      stash.push(notice);

      fallout.set(idx, stash);
    });
  });

  return fallout;
}

function pickSeoConsoleSignals(payload: ConsoleMonitorReport, fingerprint: RegExp): ConsoleIssue[] {
  const accumulator: ConsoleIssue[] = [];

  payload.consoleWarnings.forEach((entry) => {
    if (fingerprint.test(entry.text)) accumulator.push(entry);
  });

  payload.consoleErrors.forEach((entry) => {
    if (fingerprint.test(entry.text)) accumulator.push(entry);
  });

  payload.pageErrors.forEach((snippet) => {
    if (fingerprint.test(snippet))
      accumulator.push({
        type: 'error',

        text: snippet,
      });
  });

  return accumulator;
}

function consoleIssueAdapter(message: ConsoleIssue): SeoIssue[] {
  if (!message.text) return [];

  const escalate =
    message.type === 'error' ? 'warn' : message.type.includes('warn') ? 'warn' : 'info';

  return [
    {
      severity: escalate,

      code: 'console:seo-signal',

      message: `Console emitted SEO-sensitive telemetry (${message.type}).`,

      detail: message.text.slice(0, 400),
    },
  ];
}

async function synthesizeSeoBrief(
  rows: readonly SeoPageAuditRecord[],
): Promise<Record<string, unknown> | undefined> {
  if (!aiClient.isEnabled()) return undefined;

  try {
    const payload = {
      pagesVisited: rows.length,

      spotlight: rows

        .map((record) => ({
          url: record.url,

          titleCue: record.metadataSlice.title?.slice(0, 160),

          codes: [...new Set(record.consolidatedIssues.map((issue) => issue.code))].slice(0, 24),
        }))

        .slice(0, 55),
    };

    const conversation: ChatMessage[] = [
      {
        role: 'system',

        content: `You are an AEM enterprise SEO director. Produce JSON ONLY with:


{ "executiveSummary": string, "prioritizedActions": [{"code_hint":string,"rationale":string,"owner":string}], "coverageNotes": string }`.trim(),
      },

      { role: 'user', content: JSON.stringify(payload).slice(0, 13_600) },
    ];

    const body = await aiClient.chat(conversation, {
      jsonMode: true,

      temperature: 0.18,

      maxTokens: 920,
    });

    return JSON.parse(body) as Record<string, unknown>;
  } catch {
    return { failure: true, acknowledged: aiClient.isEnabled() };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
