// AI Generated Code by Deloitte + Cursor (BEGIN)

import type { SeoIssue } from './metadata-validator';
import type { APIRequestContext } from '@playwright/test';

export interface SitemapHarvestOptions {
  robotsPath?: string;
  /** Additional sitemap seeds (absolute URLs). */
  extraSeeds?: string[];
  /** Safety cap across all collected `<loc>` values. Default 2500. */

  maxLocEntries?: number;
  requestTimeoutMs?: number;
}

const LOC_PATTERN = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;

async function fetchText(
  api: APIRequestContext,
  url: string,
  timeoutMs: number,
): Promise<string | null> {
  try {
    const res = await api.get(url, { timeout: timeoutMs });

    if (!res.ok()) return null;

    return await res.text();
  } catch {
    return null;
  }
}

function parseRobotSitemapHints(body: string): string[] {
  const urls: string[] = [];

  body.split(/\r?\n/).forEach((raw) => {
    const trimmed = raw.trim();

    const m = /^sitemap:\s*(.+)$/i.exec(trimmed);

    if (!m?.[1]) return;

    urls.push(m[1].trim());
  });

  return [...new Set(urls)];
}

function consumeLoc(xml: string, cap: number): { urls: string[]; capped: boolean } {
  LOC_PATTERN.lastIndex = 0;

  const urls: string[] = [];

  let m;

  while ((m = LOC_PATTERN.exec(xml)) !== null) {
    const chunk = m[1]?.trim();

    if (chunk) urls.push(chunk);

    if (urls.length >= cap) {
      LOC_PATTERN.lastIndex = 0;

      return { urls: urls.slice(), capped: true };
    }
  }

  LOC_PATTERN.lastIndex = 0;

  return { urls, capped: false };
}

function normalizeComparableUrl(urlStr: string, stripSearch: boolean): string {
  try {
    const u = new URL(urlStr);

    u.hash = '';

    if (stripSearch) u.search = '';

    if (u.pathname !== '/' && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }

    return u.toString();
  } catch {
    return urlStr;
  }
}

export async function harvestSitemapInventory(
  api: APIRequestContext,

  publishOrigin: string,

  opts: SitemapHarvestOptions = {},
): Promise<{
  sitemapSeeds: string[];
  flattenedUrls: string[];
  capped: boolean;
  issues: SeoIssue[];
}> {
  const issues: SeoIssue[] = [];

  const timeout = opts.requestTimeoutMs ?? 25_000;

  const cap = opts.maxLocEntries ?? 2500;

  const robotsUrl = new URL(opts.robotsPath ?? '/robots.txt', publishOrigin).toString();

  const robotsBody = await fetchText(api, robotsUrl, timeout);

  const robotsSitemaps = robotsBody ? parseRobotSitemapHints(robotsBody) : [];

  if (!robotsBody)
    issues.push({
      severity: 'warn',

      code: 'sitemap:robots-unreadable',

      message: 'robots.txt could not be downloaded.',

      detail: robotsUrl.slice(0, 260),
    });
  else if (!robotsSitemaps.length)
    issues.push({
      severity: 'info',

      code: 'sitemap:no-robots-declaration',

      message: 'robots.txt did not declare `Sitemap:` entries.',
    });

  const flattened: string[] = [];

  let globalCapped = false;

  const seeds = [...(opts.extraSeeds ?? []), ...robotsSitemaps];

  /** Normalized queue */

  const queue = [...new Set(seeds)];

  const visited = new Set<string>();

  while (queue.length && flattened.length < cap) {
    const next = queue.shift();

    if (!next || visited.has(next)) continue;

    visited.add(next);

    const xml = await fetchText(api, next, timeout);

    if (!xml?.trim()) {
      issues.push({
        severity: 'warn',

        code: 'sitemap:fetch-failed',

        message: 'Unable to read sitemap document.',

        detail: next.slice(0, 260),
      });

      continue;
    }

    const isIndex = /<sitemapindex/i.test(xml);

    const harvested = consumeLoc(xml, isIndex ? cap : cap - flattened.length);

    globalCapped ||= harvested.capped;

    if (isIndex) {
      harvested.urls

        .filter((u) => /\.xml(\?|$)/i.test(u))

        .forEach((u) => queue.push(u));

      continue;
    }

    harvested.urls.forEach((u) => flattened.push(u));
  }

  const uniqueLeaves = [...new Set(flattened)];

  if (!uniqueLeaves.length && robotsSitemaps.length)
    issues.push({
      severity: 'warn',

      code: 'sitemap:no-urls-materialized',

      message:
        'Sitemap seeds exist but yielded zero URLs — investigate dispatcher auth or AEM sitemap servlet.',
    });

  return {
    sitemapSeeds: [...robotsSitemaps],

    flattenedUrls: uniqueLeaves,

    capped: globalCapped,

    issues,
  };
}

/** Cross-check head hints + canonical hints against harvested inventory (non-blocking telemetry). */

export function auditPageSitemapLinkage(opts: {
  pageCanonical?: string;

  headSitemapHints: readonly string[];

  harvestIssues: readonly SeoIssue[];

  harvestUrls: readonly string[];

  harvestSeeds: readonly string[];

  harvestCapped: boolean;
}) {
  const issues: SeoIssue[] = [...opts.harvestIssues];

  if (!opts.headSitemapHints.length && !opts.harvestSeeds.length)
    issues.push({
      severity: 'warn',

      code: 'sitemap:no-discovery-hooks',

      message:
        'No `<link rel="sitemap>` head fragment and robots did not advertise sitemaps — verify AEM SEO / dispatcher configuration.',
    });

  if (!opts.headSitemapHints.length && opts.harvestSeeds.length)
    issues.push({
      severity: 'info',

      code: 'sitemap:head-redundancy-tip',

      message:
        'Sitemaps surfaced via robots.txt only — AEM teams often mirror discovery using `<link rel="sitemap" href="...">` for authoring parity.',
    });

  const canonicalHref = opts.pageCanonical;

  if (canonicalHref && opts.harvestUrls.length)
    try {
      const needle = normalizeComparableUrl(canonicalHref, true);

      const match = opts.harvestUrls.some((row) => normalizeComparableUrl(row, true) === needle);

      if (!match)
        issues.push({
          severity: 'info',

          code: 'sitemap:canonical-absent-sample',

          message:
            'Canonical URL was not matched against harvested sitemap sample — may still exist outside cap.',

          detail: canonicalHref.slice(0, 260),
        });
    } catch {
      /* swallow parse errors */
    }

  if (opts.harvestCapped)
    issues.push({
      severity: 'info',

      code: 'sitemap:inventory-cap',

      message:
        'Sitemap traversal hit maxLocEntries — raise SitemapHarvestOptions.maxLocEntries for deeper enterprise coverage.',
    });

  return issues;
}

// AI Generated Code by Deloitte + Cursor (END)
