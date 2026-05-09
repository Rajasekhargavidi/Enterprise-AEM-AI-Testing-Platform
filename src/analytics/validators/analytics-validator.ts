// AI Generated Code by Deloitte + Cursor (BEGIN)
import { z, type ZodSchema } from 'zod';

import { createLogger } from '@utils/logger';

import type { AnalyticsEvent } from '../collectors';

const log = createLogger({ module: 'analytics-validator' });

export interface ExpectedEvent {
  eventName: string | RegExp;
  provider?: string;
  schema?: ZodSchema;
  matcher?: (payload: Record<string, unknown>) => boolean;
}

export interface ValidationResult {
  matched: boolean;
  expected: ExpectedEvent;
  actual?: AnalyticsEvent;
  errors: string[];
}

export class AnalyticsValidator {
  static expectEvent(events: AnalyticsEvent[], expected: ExpectedEvent): ValidationResult {
    const matcher =
      typeof expected.eventName === 'string'
        ? new RegExp(`^${expected.eventName}$`, 'i')
        : expected.eventName;

    const candidates = events.filter((e) => {
      if (expected.provider && e.provider !== expected.provider) return false;
      return matcher.test(e.eventName);
    });

    if (candidates.length === 0) {
      const error = `No analytics events matched name=${expected.eventName} provider=${expected.provider ?? 'any'}`;
      log.warn(error);
      return { matched: false, expected, errors: [error] };
    }

    for (const cand of candidates) {
      const errors: string[] = [];
      if (expected.schema) {
        const parsed = expected.schema.safeParse(cand.payload);
        if (!parsed.success) {
          errors.push(`Schema mismatch: ${parsed.error.message}`);
        }
      }
      if (expected.matcher && !expected.matcher(cand.payload)) {
        errors.push('Custom matcher returned false');
      }
      if (errors.length === 0) {
        return { matched: true, expected, actual: cand, errors: [] };
      }
    }

    return {
      matched: false,
      expected,
      actual: candidates[0],
      errors: [`${candidates.length} candidates found but none satisfied schema/matcher.`],
    };
  }

  static expectAll(events: AnalyticsEvent[], expectations: ExpectedEvent[]): ValidationResult[] {
    return expectations.map((e) => this.expectEvent(events, e));
  }

  static commonSchemas = {
    pageView: z.object({
      en: z.string().optional(),
      dl: z.string().optional(),
      dt: z.string().optional(),
    }),
    purchase: z.object({
      en: z.string().optional(),
      tr: z.union([z.string(), z.number()]).optional(),
      cu: z.string().optional(),
    }),
  };
}
// AI Generated Code by Deloitte + Cursor (END)
