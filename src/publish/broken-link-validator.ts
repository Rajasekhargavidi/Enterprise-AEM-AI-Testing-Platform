// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { createLogger, type Logger } from '@utils/logger';

import type { APIRequestContext, Page } from '@playwright/test';

export interface LinkProbeResult {
  href: string;
  status?: number;
  ok?: boolean;
  reason?: string;
}

export interface BrokenLinkReport {
  totalChecked: number;
  broken: LinkProbeResult[];
  skipped: LinkProbeResult[];
  durationMs: number;
}

export interface BrokenLinkValidatorOptions {
  sameOriginOnly?: boolean;
  includeHashOnly?: boolean;
  skipPrefixes?: string[];
  concurrency?: number;
  probeTimeoutMs?: number;
  preferGet?: boolean;
  logger?: Logger;
}

function normalizeUrl(raw: string, base: URL): URL | null {
  try {
    return new URL(raw, base.origin + base.pathname);
  } catch {
    return null;
  }
}

async function poolMap<TItem, TResult>(
  items: readonly TItem[],
  concurrency: number,
  mapper: (item: TItem) => Promise<TResult>,
): Promise<TResult[]> {
  const results: TResult[] = [];
  results.length = items.length;
  let nextIndex = 0;

  async function worker(): Promise<void> {
    for (;;) {
      const i = nextIndex++;
      if (i >= items.length) return;
      results[i] = await mapper(items[i]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(items.length, 1)) }, () =>
    worker(),
  );
  await Promise.all(workers);
  return results;
}

/**
 * Discovers anchors and probes reachability via `APIRequestContext` (inherits cookies).
 */
export class BrokenLinkValidator {
  private readonly log: Logger;

  constructor(private readonly opts: BrokenLinkValidatorOptions = {}) {
    this.log = opts.logger ?? createLogger({ module: 'BrokenLinkValidator' });
  }

  async validatePage(page: Page, requestCtx?: APIRequestContext): Promise<BrokenLinkReport> {
    const started = Date.now();
    const skipPrefixes = this.opts.skipPrefixes ?? [
      'mailto:',
      'tel:',
      'javascript:',
      'data:',
      '#',
      'about:',
      'blob:',
    ];

    const hrefs = await page.evaluate(() => {
      const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'));
      return anchors.map((a) => a.getAttribute('href') ?? '').filter(Boolean);
    });

    const pageUrl = new URL(page.url());
    const sameOriginOnly = this.opts.sameOriginOnly ?? true;
    const includeHashOnly = this.opts.includeHashOnly ?? false;

    const candidates: string[] = [];
    const skippedDuringCollection: LinkProbeResult[] = [];

    for (const raw of [...new Set(hrefs)]) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (skipPrefixes.some((p) => trimmed.toLowerCase().startsWith(p.toLowerCase()))) {
        skippedDuringCollection.push({ href: trimmed, reason: 'skipped-by-prefix', ok: true });
        continue;
      }

      const parsed =
        trimmed.startsWith('http') || trimmed.startsWith('//')
          ? safeParse(trimmed, pageUrl)
          : normalizeUrl(trimmed, pageUrl);

      if (!parsed) {
        skippedDuringCollection.push({ href: trimmed, reason: 'unparseable', ok: true });
        continue;
      }

      if (
        parsed.hash &&
        !parsed.pathname &&
        !parsed.search &&
        parsed.origin === pageUrl.origin &&
        !includeHashOnly
      ) {
        skippedDuringCollection.push({ href: parsed.href, reason: 'hash-only-internal', ok: true });
        continue;
      }

      if (sameOriginOnly && parsed.origin !== pageUrl.origin) {
        skippedDuringCollection.push({ href: parsed.href, reason: 'external-skipped', ok: true });
        continue;
      }

      const probeUrl = parsed.href.split('#')[0];
      if (!candidates.includes(probeUrl)) candidates.push(probeUrl);
    }

    const api = requestCtx ?? page.context().request;
    const concurrency = this.opts.concurrency ?? 8;
    const timeout = this.opts.probeTimeoutMs ?? config.timeouts.navigation;

    if (candidates.length === 0) {
      return {
        totalChecked: 0,
        broken: [],
        skipped: skippedDuringCollection,
        durationMs: Date.now() - started,
      };
    }

    const probes = await poolMap(candidates, concurrency, async (href) =>
      this.probeHref(api, href, timeout),
    );
    const broken = probes.filter((p) => p.ok === false);
    broken.forEach((b) =>
      this.log.warn('Unreachable link probe', {
        href: b.href.slice(0, 300),
        reason: b.reason,
        status: b.status,
      }),
    );

    const durationMs = Date.now() - started;
    this.log.info('Link validation complete', {
      totalChecked: candidates.length,
      broken: broken.length,
      skipped: skippedDuringCollection.length,
      durationMs,
    });

    return {
      totalChecked: candidates.length,
      broken,
      skipped: skippedDuringCollection,
      durationMs,
    };
  }

  private async probeHref(
    api: APIRequestContext,
    href: string,
    timeout: number,
  ): Promise<LinkProbeResult> {
    const seq = this.opts.preferGet ? (['GET', 'HEAD'] as const) : (['HEAD', 'GET'] as const);

    for (const method of seq) {
      try {
        const res = await api.fetch(href, {
          method,
          timeout,
          failOnStatusCode: false,
          maxRedirects: 10,
          ignoreHTTPSErrors: true,
        });
        const status = res.status();
        await res.dispose().catch(() => undefined);

        if (method === 'HEAD' && (status === 405 || status === 501)) continue;
        if (status >= 200 && status < 400) return { href, status, ok: true };
        if (method === 'HEAD') continue;

        return { href, status, ok: false, reason: `http-${status}` };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        return { href, ok: false, reason: `fetch:${msg.slice(0, 200)}` };
      }
    }

    return { href, ok: false, reason: 'probe-exhausted' };
  }
}

function safeParse(s: string, pageUrl: URL): URL | null {
  try {
    if (s.startsWith('//')) return new URL(`${pageUrl.protocol}${s}`);
    return new URL(s);
  } catch {
    return null;
  }
}
// AI Generated Code by Deloitte + Cursor (END)
