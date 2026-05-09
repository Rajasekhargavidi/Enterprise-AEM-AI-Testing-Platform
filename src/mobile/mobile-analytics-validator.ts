// AI Generated Code by Deloitte + Cursor (BEGIN)

import { AnalyticsCollector } from '@analytics/index';
import { AnalyticsValidator } from '@analytics/validators/analytics-validator';
import { config } from '@config/index';
import { createLogger, type Logger } from '@utils/logger';

import type { ExpectedEvent, ValidationResult } from '@analytics/index';
import type { Page } from '@playwright/test';

export interface MobileAnalyticsValidationOutcome {
  matchedAggregate: boolean;
  validations: ValidationResult[];
  capturedCount: number;
}

export interface MobileAnalyticsValidatorOptions {
  logger?: Logger;
  urlPattern?: RegExp;
  /** After attach, reload the page to capture the first mobile page_view burst. Default true. */
  reloadAfterAttach?: boolean;
  gotoOptions?: NonNullable<Parameters<Page['reload']>[0]>;
}

/**
 * Captures analytics telemetry on a mobile-emulated page and validates expectations.
 */
export class MobileAnalyticsValidator {
  private readonly log: Logger;

  constructor(opts: MobileAnalyticsValidatorOptions = {}) {
    this.log = opts.logger ?? createLogger({ module: 'MobileAnalyticsValidator' });
  }

  /** Attach collector, optionally reload, detach, then run {@link AnalyticsValidator} rules. */
  async validateExpectations(
    page: Page,
    expectations: ExpectedEvent[],
    opts: MobileAnalyticsValidatorOptions = {},
  ): Promise<MobileAnalyticsValidationOutcome> {
    if (!config.analytics.enabled) {
      this.log.warn('Analytics disabled in app config — returning empty outcome');
      return {
        matchedAggregate: true,
        validations: [],
        capturedCount: 0,
      };
    }

    const collector = new AnalyticsCollector(opts.urlPattern);
    collector.attach(page);

    const reload = opts.reloadAfterAttach ?? true;
    if (reload) {
      await page.reload(
        opts.gotoOptions ?? { waitUntil: 'load', timeout: config.timeouts.navigation },
      );
    } else {
      await page.waitForLoadState('load').catch(() => undefined);
    }

    collector.detach(page);
    const events = collector.getEvents();
    const validations =
      expectations.length > 0
        ? AnalyticsValidator.expectAll(events, expectations)
        : ([] as ValidationResult[]);

    const matchedAggregate = validations.length === 0 || validations.every((v) => v.matched);

    this.log.info('Mobile analytics validation done', {
      captured: events.length,
      matchedAggregate,
      rules: expectations.length,
    });

    return {
      matchedAggregate,
      validations,
      capturedCount: events.length,
    };
  }

  /** Convenience preset: typical mobile page instrumentation patterns. */
  static defaultExpectations(): ExpectedEvent[] {
    return [{ eventName: /page_view|page\b|\/b\/ss\/|demdex|collect/i }];
  }
}

// AI Generated Code by Deloitte + Cursor (END)
