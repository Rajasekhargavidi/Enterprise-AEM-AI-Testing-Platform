// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { createLogger } from '@utils/logger';

import { NetworkCollector, type NetworkEvent } from './network-collector';

import type { Page } from '@playwright/test';

const log = createLogger({ module: 'analytics-collector' });

export interface AnalyticsEvent {
  provider: string;
  eventName: string;
  payload: Record<string, unknown>;
  url: string;
  timestamp: string;
}

const PROVIDER_PATTERNS: Record<string, RegExp> = {
  ga4: /google-analytics\.com\/g\/collect|googletagmanager\.com\/g\/collect/i,
  segment: /api\.segment\.io\/v1\/(track|page|identify)/i,
  amplitude: /api(\.eu)?\.amplitude\.com\/2\/httpapi/i,
  mixpanel: /api\.mixpanel\.com\/track/i,
  adobe: /\.demdex\.net|\.omtrdc\.net/i,
};

export class AnalyticsCollector {
  private readonly network: NetworkCollector;
  private readonly events: AnalyticsEvent[] = [];

  constructor(urlPattern?: RegExp) {
    const combined = urlPattern ?? this.buildCombinedPattern();
    this.network = new NetworkCollector({
      urlFilter: combined,
      captureRequestBody: true,
      captureResponseBody: false,
    });
  }

  attach(page: Page): void {
    if (!config.analytics.enabled) {
      log.debug('Analytics capture disabled by config');
      return;
    }
    this.network.attach(page);
    log.info('Analytics collector attached');
  }

  detach(page: Page): void {
    this.network.detach(page);
    this.parse();
    log.info('Analytics collector detached', { capturedEvents: this.events.length });
  }

  getEvents(): AnalyticsEvent[] {
    if (this.events.length === 0) {
      this.parse();
    }
    return [...this.events];
  }

  filterByProvider(provider: string): AnalyticsEvent[] {
    return this.getEvents().filter((e) => e.provider === provider);
  }

  filterByEvent(eventName: string | RegExp): AnalyticsEvent[] {
    const matcher = typeof eventName === 'string' ? new RegExp(eventName, 'i') : eventName;
    return this.getEvents().filter((e) => matcher.test(e.eventName));
  }

  rawNetworkEvents(): NetworkEvent[] {
    return this.network.getEvents();
  }

  private buildCombinedPattern(): RegExp {
    const sources = Object.values(PROVIDER_PATTERNS).map((r) => r.source);
    return new RegExp(sources.join('|'), 'i');
  }

  private detectProvider(url: string): string {
    for (const [name, pattern] of Object.entries(PROVIDER_PATTERNS)) {
      if (pattern.test(url)) return name;
    }
    return 'unknown';
  }

  private parse(): void {
    this.events.length = 0;
    for (const evt of this.network.getEvents()) {
      const provider = this.detectProvider(evt.url);
      const payload = this.parsePayload(evt);
      this.events.push({
        provider,
        eventName: this.extractEventName(provider, payload, evt.url),
        payload,
        url: evt.url,
        timestamp: evt.timestamp,
      });
    }
  }

  private parsePayload(evt: NetworkEvent): Record<string, unknown> {
    if (!evt.requestBody) return this.parseQueryString(evt.url);
    try {
      return JSON.parse(evt.requestBody) as Record<string, unknown>;
    } catch {
      return this.parseQueryString(evt.requestBody);
    }
  }

  private parseQueryString(input: string): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    try {
      const queryIndex = input.indexOf('?');
      const qs = queryIndex >= 0 ? input.slice(queryIndex + 1) : input;
      const params = new URLSearchParams(qs);
      params.forEach((v, k) => {
        out[k] = v;
      });
    } catch {
      // ignore unparsable bodies
    }
    return out;
  }

  private extractEventName(
    provider: string,
    payload: Record<string, unknown>,
    url: string,
  ): string {
    switch (provider) {
      case 'ga4':
        return String(payload.en ?? payload.event ?? 'unknown');
      case 'segment':
        return String(payload.event ?? payload.type ?? 'unknown');
      case 'amplitude':
        return String(payload.event_type ?? 'unknown');
      case 'mixpanel':
        return String(payload.event ?? 'unknown');
      default:
        return new URL(url).pathname;
    }
  }
}
// AI Generated Code by Deloitte + Cursor (END)
