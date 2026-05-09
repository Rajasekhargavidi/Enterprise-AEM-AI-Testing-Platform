// AI Generated Code by Deloitte + Cursor (BEGIN)
import { config } from '@config/index';
import { createLogger } from '@utils/logger';

import type { ConsoleMessage, Page, Request } from '@playwright/test';
import type { Logger } from '@utils/logger';

export interface ConsoleIssue {
  type: 'error' | 'warn' | 'warning' | 'debug' | 'info' | 'verbose' | 'unknown';
  text: string;
  location?: { url?: string; line?: number; column?: number };
}

export interface FailedRequestIssue {
  url: string;
  method: string;
  failure?: string;
  resourceType: string;
}

/** Structured summary suitable for CI reports and deduplication. */
export interface ConsoleMonitorReport {
  startedAt: string;
  finishedAt: string;
  pageUrl: string;
  consoleErrors: ConsoleIssue[];
  consoleWarnings: ConsoleIssue[];
  /** non-error console types for optional triage */
  otherConsole: ConsoleIssue[];
  pageErrors: string[];
  failedRequests: FailedRequestIssue[];
  hasBlockingIssues: boolean;
}

export interface ConsoleMonitorOptions {
  /** Treat `console.warning` as blocking. Default true. */
  treatWarningsAsBlocking?: boolean;
  /** Capture failed navigations / XHR where Playwright exposes failure. Default true. */
  captureFailedRequests?: boolean;
  /** Patterns to ignore (matched against message text). */
  ignoreMessagePatterns?: RegExp[];
  /** Custom child logger (inherits module context). */
  logger?: Logger;
}

/**
 * Attaches Playwright listeners for console, page errors, and failed requests.
 * Call `start()` before navigation and `finish()` to obtain a structured report.
 */
export class ConsoleMonitor {
  private readonly page: Page;
  private readonly log: Logger;
  private readonly opts: Required<
    Pick<ConsoleMonitorOptions, 'treatWarningsAsBlocking' | 'captureFailedRequests'>
  > & { ignoreMessagePatterns: RegExp[] };

  private attached = false;
  private startedAt = '';
  private consoleErrors: ConsoleIssue[] = [];
  private consoleWarnings: ConsoleIssue[] = [];
  private otherConsole: ConsoleIssue[] = [];
  private pageErrors: string[] = [];
  private failedRequests: FailedRequestIssue[] = [];

  private readonly onConsoleMessage = (msg: ConsoleMessage) => {
    const type = msg.type() as ConsoleIssue['type'];
    const text = msg.text();
    if (this.opts.ignoreMessagePatterns.some((p) => p.test(text))) {
      this.log.debug('Console message ignored by pattern', { type, text: text.slice(0, 120) });
      return;
    }

    const issue: ConsoleIssue = {
      type,
      text,
      location: msg.location()?.url
        ? {
            url: msg.location().url,
            line: msg.location().lineNumber,
            column: msg.location().columnNumber,
          }
        : undefined,
    };

    if (type === 'error') {
      this.consoleErrors.push(issue);
      this.log.warn('Browser console error', { text: text.slice(0, 500) });
      return;
    }
    if (type === 'warn' || type === 'warning') {
      this.consoleWarnings.push(issue);
      this.log.info('Browser console warning', { text: text.slice(0, 400) });
      return;
    }
    this.otherConsole.push(issue);
  };

  private readonly onPageError = (err: Error) => {
    const text = err.message;
    this.pageErrors.push(text);
    this.log.error('Uncaught page error', { message: text.slice(0, 800) });
  };

  private readonly onRequestFailed = (req: Request) => {
    const failure = req.failure();
    this.failedRequests.push({
      url: req.url(),
      method: req.method(),
      failure: failure?.errorText,
      resourceType: req.resourceType(),
    });
    this.log.warn('Request failed', {
      url: req.url(),
      failure: failure?.errorText,
      resourceType: req.resourceType(),
    });
  };

  constructor(page: Page, options: ConsoleMonitorOptions = {}) {
    this.page = page;
    this.log = options.logger ?? createLogger({ module: 'ConsoleMonitor' });
    this.opts = {
      treatWarningsAsBlocking: options.treatWarningsAsBlocking ?? true,
      captureFailedRequests: options.captureFailedRequests ?? true,
      ignoreMessagePatterns: options.ignoreMessagePatterns ?? [
        /Download the React DevTools/i,
        /favicon\.ico/i,
      ],
    };
  }

  /** Idempotent attach of listeners. */
  start(): void {
    if (this.attached) return;
    this.startedAt = new Date().toISOString();
    this.log.info('Console monitor started');
    this.page.on('console', this.onConsoleMessage);
    this.page.on('pageerror', this.onPageError);
    if (this.opts.captureFailedRequests) {
      this.page.on('requestfailed', this.onRequestFailed);
    }
    this.attached = true;
  }

  /** Detaches listeners and returns structured report. */
  finish(): ConsoleMonitorReport {
    if (this.attached) {
      this.page.off('console', this.onConsoleMessage);
      this.page.off('pageerror', this.onPageError);
      this.page.off('requestfailed', this.onRequestFailed);
      this.attached = false;
      this.log.info('Console monitor stopped');
    }

    const finishedAt = new Date().toISOString();
    const blockingFromConsole =
      this.consoleErrors.length > 0 ||
      (this.opts.treatWarningsAsBlocking && this.consoleWarnings.length > 0);
    const hasBlockingIssues =
      blockingFromConsole || this.pageErrors.length > 0 || this.failedRequests.length > 0;

    return {
      startedAt: this.startedAt || finishedAt,
      finishedAt,
      pageUrl: this.page.url(),
      consoleErrors: [...this.consoleErrors],
      consoleWarnings: [...this.consoleWarnings],
      otherConsole: [...this.otherConsole],
      pageErrors: [...this.pageErrors],
      failedRequests: [...this.failedRequests],
      hasBlockingIssues,
    };
  }

  /** Clears captured buffers without detaching (continue monitoring). */
  clear(): void {
    this.consoleErrors = [];
    this.consoleWarnings = [];
    this.otherConsole = [];
    this.pageErrors = [];
    this.failedRequests = [];
    this.log.debug('Console monitor buffers cleared');
  }

  /**
   * Convenience: start → run async work → finish.
   */
  static async capture(
    page: Page,
    work: () => Promise<void>,
    options?: ConsoleMonitorOptions,
  ): Promise<ConsoleMonitorReport> {
    const mon = new ConsoleMonitor(page, options);
    mon.start();
    let report: ConsoleMonitorReport;
    try {
      await work();
    } finally {
      report = mon.finish();
    }
    return report;
  }
}

/**
 * Playwright soft assertion helper: throws with structured context if blocking issues exist.
 */
export function assertNoConsoleBlockingIssues(
  report: ConsoleMonitorReport,
  log: Logger = createLogger({ module: 'assertNoConsoleBlockingIssues' }),
): void {
  if (!report.hasBlockingIssues) return;
  const summary = {
    errors: report.consoleErrors.length,
    warnings: report.consoleWarnings.length,
    pageErrors: report.pageErrors.length,
    failedRequests: report.failedRequests.length,
  };
  log.error('Blocking console / network issues detected', summary);
  throw new Error(`Publish validation: console/network issues — ${JSON.stringify(summary)}`);
}

export const DEFAULT_PUBLISH_TIMEOUT_MS = config.timeouts.navigation;
// AI Generated Code by Deloitte + Cursor (END)
