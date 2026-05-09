// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import { beaconKeySynonyms, coalesceAdobeParams, type AdobeParamMap } from './analytics-schema';
import { NetworkCollector } from './collectors/network-collector';

import type { NetworkEvent } from './collectors/network-collector';
import type { Page } from '@playwright/test';

export type AnalyticsHitCategory =
  | 'page_load'
  | 'custom_link'
  | 'download'
  | 'exit'
  | 'edge_batch'
  | 'unknown';

export interface InterceptedAnalyticsRequest {
  id: number;
  url: string;
  method: string;
  timestamp: string;
  durationMs?: number;
  status?: number;
  category: AnalyticsHitCategory;
  /** Flattened key/value telemetry (queries + decoded JSON blobs when possible). */
  params: AdobeParamMap;
  rawBodySnippet?: string;
}

export interface AnalyticsInterceptorOptions {
  endpointPatternGlob?: string;
  extraUrlMatchers?: readonly RegExp[];
  capturePreviewBytes?: number;
  logger?: Logger;
}

/** Convert simple glob fragments from config into permissive substring RegExp (first token pass-through). */
export function analyticsEndpointGlobToRegex(globPattern: string): RegExp | null {
  const trimmed = globPattern.trim().replace(/^['"]|['"]$/g, '');
  if (!trimmed || trimmed === '*') return null;
  const segments = trimmed
    .replace(/\*\*/g, '')
    .split(/[^a-z0-9_-]+/i)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => chunk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (segments.length === 0) return null;
  return new RegExp(segments.join('|'), 'i');
}

export function buildAnalyticsUrlCombinedRegex(opts: AnalyticsInterceptorOptions = {}): RegExp {
  const segments: string[] = [
    'demdex\\.net',
    'omtrdc\\.net',
    'adobedc\\.net',
    '2o7\\.net',
    'everesttech\\.net',
    'experience\\.adobe\\.com',
    '\\/b\\/ss\\/',
  ];

  const fromConfig = analyticsEndpointGlobToRegex(
    opts.endpointPatternGlob ?? config.analytics.endpointPattern,
  );

  if (fromConfig?.source?.length && fromConfig.source !== '(?:)') {
    segments.push(`(?:${fromConfig.source})`);
  }

  for (const re of opts.extraUrlMatchers ?? []) {
    segments.push(`(?:${re.source})`);
  }

  return new RegExp(segments.filter(Boolean).join('|'), 'i');
}

function categorizeAdobeHit(params: AdobeParamMap): AnalyticsHitCategory {
  const pe = (params.pe ?? '').trim();
  if (!pe) {
    if (params.events && /\.?event\s*=\s*exit/i.test(params.events)) return 'exit';
    return 'page_load';
  }
  const lowered = pe.toLowerCase();
  if (lowered.includes('lnk_d')) return 'download';
  if (lowered.includes('lnk_e')) return 'exit';
  return 'custom_link';
}

function flattenJsonBody(body: string): Record<string, unknown> {
  try {
    return JSON.parse(body) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function unwrapEdgeEnvelope(json: Record<string, unknown>): Record<string, unknown> {
  if (Array.isArray(json.events) && json.events.length > 0) {
    const first = json.events[0];
    if (first && typeof first === 'object' && 'xdm' in first) {
      const xdm = (first as { xdm?: Record<string, unknown> }).xdm ?? {};
      return { ...json, ...(typeof xdm === 'object' && xdm !== null ? xdm : {}) };
    }
  }
  return json;
}

/**
 * Lightweight network interception focused on validating Adobe beacon traffic.
 *
 * Implements Playwright-first listeners wrapping {@link NetworkCollector} so payloads stay inspectable offline.
 */
export class AnalyticsInterceptor {
  private readonly log: Logger;
  private readonly network: NetworkCollector;
  private readonly previewBytes: number;

  constructor(interceptorOpts: AnalyticsInterceptorOptions = {}) {
    const urlFilter = buildAnalyticsUrlCombinedRegex(interceptorOpts);
    this.network = new NetworkCollector({
      urlFilter,
      captureRequestBody: true,
      captureResponseBody: false,
      maxBodyBytes: interceptorOpts.capturePreviewBytes ?? 200_000,
    });
    this.previewBytes = interceptorOpts.capturePreviewBytes ?? 4_096;
    this.log = interceptorOpts.logger ?? createLogger({ module: 'AnalyticsInterceptor' });
  }

  attach(page: Page): void {
    if (!config.analytics.enabled) {
      this.log.debug('Analytics capture disabled globally — interceptor attach skipped.');
      return;
    }
    this.network.attach(page);
    this.log.info('Analytics interceptor attached.');
  }

  detach(page: Page): void {
    this.network.detach(page);
    this.log.info('Analytics interceptor detached.');
  }

  clear(): void {
    this.network.clear();
  }

  /** Normalised analytic hits enriched with heuristic classification. */
  getHits(): InterceptedAnalyticsRequest[] {
    return this.network.getEvents().map((evt, idx) => this.mapNetworkEvent(evt, idx));
  }

  getLatestHit(category?: AnalyticsHitCategory): InterceptedAnalyticsRequest | undefined {
    const hits = this.getHits();
    if (!category) return hits.at(-1);
    return [...hits].reverse().find((h) => h.category === category);
  }

  hitsMatching(
    paramKey: string,
    predicate: (value: string) => boolean,
  ): InterceptedAnalyticsRequest[] {
    const synonyms = beaconKeySynonyms(paramKey);
    return this.getHits().filter((h) =>
      synonyms.some((syn) => {
        const candidate = h.params[syn];
        return candidate !== undefined && predicate(candidate);
      }),
    );
  }

  rawNetworkEvents(): NetworkEvent[] {
    return this.network.getEvents();
  }

  async waitForAdditionalHits(
    previousCount: number,
    opts: { timeoutMs?: number; pollMs?: number } = {},
  ): Promise<InterceptedAnalyticsRequest[]> {
    const timeoutMs = opts.timeoutMs ?? 8_000;
    const pollMs = opts.pollMs ?? 100;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const hits = this.getHits();
      if (hits.length > previousCount) return hits.slice(previousCount);
      await sleep(pollMs);
    }
    throw new Error(
      `Timed out (${timeoutMs}ms) waiting for analytics hit (had ${previousCount}, now ${this.getHits().length}).`,
    );
  }

  private mapNetworkEvent(evt: NetworkEvent, idx: number): InterceptedAnalyticsRequest {
    const url = evt.url;

    try {
      const parsedUrl = new URL(url);
      const urlParams = coalesceAdobeParams({}, parsedUrl.searchParams);

      let bodyParams: AdobeParamMap = {};
      if (evt.requestBody?.trim()) {
        const raw = evt.requestBody.trim();
        if (raw.startsWith('{')) {
          const merged = unwrapEdgeEnvelope(flattenJsonBody(raw));
          bodyParams = coalesceAdobeParams(merged);
        } else {
          bodyParams = coalesceAdobeParams({}, new URLSearchParams(raw));
        }
      }

      const params: AdobeParamMap = { ...bodyParams, ...urlParams };

      const looksLikeEdgeBatch =
        /\/ee\/|\/interactivity\//i.test(parsedUrl.pathname) ||
        /\.adobedc\.net/i.test(parsedUrl.hostname) ||
        /experience\.adobe\.com/i.test(parsedUrl.hostname);

      let category: AnalyticsHitCategory = looksLikeEdgeBatch
        ? 'edge_batch'
        : categorizeAdobeHit(params);

      if (looksLikeEdgeBatch && evt.requestBody?.includes('"events"')) {
        category = 'edge_batch';
      }

      return {
        id: idx + 1,
        url,
        method: evt.method,
        timestamp: evt.timestamp,
        durationMs: evt.durationMs,
        status: evt.status,
        category,
        params,
        rawBodySnippet: evt.requestBody?.slice(0, this.previewBytes),
      };
    } catch (err) {
      this.log.warn('Failed parsing analytics URL payload', {
        url,
        reason: err instanceof Error ? err.message : String(err),
      });
      return {
        id: idx + 1,
        url,
        method: evt.method,
        timestamp: evt.timestamp,
        durationMs: evt.durationMs,
        status: evt.status,
        category: 'unknown',
        params: {},
        rawBodySnippet: evt.requestBody?.slice(0, this.previewBytes),
      };
    }
  }
}

// AI Generated Code by Deloitte + Cursor (END)
