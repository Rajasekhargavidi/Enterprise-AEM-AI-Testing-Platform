// AI Generated Code by Deloitte + Cursor (BEGIN)
import { createLogger } from '@utils/logger';

import type { Page, Request, Response } from '@playwright/test';

const log = createLogger({ module: 'network-collector' });

export interface NetworkEvent {
  url: string;
  method: string;
  status?: number;
  resourceType: string;
  requestHeaders: Record<string, string>;
  requestBody?: string;
  responseHeaders?: Record<string, string>;
  responseBody?: string;
  timestamp: string;
  durationMs?: number;
  failed?: boolean;
  failureReason?: string;
}

export interface NetworkCollectorOptions {
  urlFilter?: RegExp;
  captureRequestBody?: boolean;
  captureResponseBody?: boolean;
  maxBodyBytes?: number;
}

export class NetworkCollector {
  private events: NetworkEvent[] = [];
  private startTimes = new Map<Request, number>();
  private readonly opts: Required<NetworkCollectorOptions>;
  private attached = false;

  constructor(opts: NetworkCollectorOptions = {}) {
    this.opts = {
      urlFilter: opts.urlFilter ?? /.*/,
      captureRequestBody: opts.captureRequestBody ?? false,
      captureResponseBody: opts.captureResponseBody ?? false,
      maxBodyBytes: opts.maxBodyBytes ?? 100_000,
    };
  }

  attach(page: Page): void {
    if (this.attached) return;
    this.attached = true;
    page.on('request', this.onRequest);
    page.on('response', this.onResponse);
    page.on('requestfailed', this.onRequestFailed);
    log.debug('Network collector attached');
  }

  detach(page: Page): void {
    if (!this.attached) return;
    page.off('request', this.onRequest);
    page.off('response', this.onResponse);
    page.off('requestfailed', this.onRequestFailed);
    this.attached = false;
    log.debug('Network collector detached', { eventCount: this.events.length });
  }

  getEvents(): NetworkEvent[] {
    return [...this.events];
  }

  filterByUrl(pattern: RegExp): NetworkEvent[] {
    return this.events.filter((e) => pattern.test(e.url));
  }

  failedRequests(): NetworkEvent[] {
    return this.events.filter((e) => e.failed || (e.status && e.status >= 400));
  }

  clear(): void {
    this.events = [];
    this.startTimes.clear();
  }

  private onRequest = (req: Request): void => {
    if (!this.opts.urlFilter.test(req.url())) return;
    this.startTimes.set(req, Date.now());
  };

  private onResponse = async (res: Response): Promise<void> => {
    const req = res.request();
    if (!this.opts.urlFilter.test(req.url())) return;
    const start = this.startTimes.get(req);
    const durationMs = start ? Date.now() - start : undefined;

    const event: NetworkEvent = {
      url: req.url(),
      method: req.method(),
      status: res.status(),
      resourceType: req.resourceType(),
      requestHeaders: req.headers(),
      timestamp: new Date().toISOString(),
      durationMs,
    };

    if (this.opts.captureRequestBody) {
      event.requestBody = this.truncate(req.postData() ?? undefined);
    }
    if (this.opts.captureResponseBody) {
      try {
        const body = await res.text();
        event.responseBody = this.truncate(body);
        event.responseHeaders = res.headers();
      } catch {
        // Some responses (e.g. redirects) cannot be read.
      }
    }

    this.events.push(event);
    this.startTimes.delete(req);
  };

  private onRequestFailed = (req: Request): void => {
    if (!this.opts.urlFilter.test(req.url())) return;
    const start = this.startTimes.get(req);
    const durationMs = start ? Date.now() - start : undefined;

    this.events.push({
      url: req.url(),
      method: req.method(),
      resourceType: req.resourceType(),
      requestHeaders: req.headers(),
      timestamp: new Date().toISOString(),
      durationMs,
      failed: true,
      failureReason: req.failure()?.errorText ?? 'unknown',
    });
    this.startTimes.delete(req);
  };

  private truncate(value: string | undefined): string | undefined {
    if (value === undefined) return undefined;
    return value.length > this.opts.maxBodyBytes
      ? `${value.slice(0, this.opts.maxBodyBytes)}…[truncated]`
      : value;
  }
}
// AI Generated Code by Deloitte + Cursor (END)
