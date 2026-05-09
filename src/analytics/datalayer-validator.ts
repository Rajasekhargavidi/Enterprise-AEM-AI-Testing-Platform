// AI Generated Code by Deloitte + Cursor (BEGIN)

import { createLogger, type Logger } from '@utils/logger';

import {
  dataLayerGa4LikeSchema,
  dataLayerPushSchema,
  validateAgainstSchema,
} from './analytics-schema';

import type { SchemaValidationOutcome } from './analytics-schema';
import type { Page } from '@playwright/test';
import type { ZodTypeAny } from 'zod';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

const CAPTURE_KEY = '__pwAnalyticsDlCaptured';

export interface DataLayerCapturedPush {
  receivedAtEpochMs: number;
  payload: unknown;
}

export interface DataLayerEventExpectation {
  /** When omitted alongside {@link predicate}, schema-only assertions run. */
  eventNameMatcher?: RegExp | string;
  payloadSchema?: ZodTypeAny;
  /** Optional predicate layered after schema satisfies. */
  predicate?: (push: Record<string, unknown>) => boolean;
}

export interface DataLayerValidationFinding {
  ok: boolean;
  expectation?: DataLayerEventExpectation;
  matchedPush?: unknown;
  issues: string[];
}

function escapeRegExp(fragment: string): string {
  return fragment.replace(/[/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function matchesEventName(candidate: Record<string, unknown>, matcher: string | RegExp): boolean {
  const ev = typeof candidate.event === 'string' ? candidate.event : undefined;
  if (!ev) return false;
  return typeof matcher === 'string'
    ? new RegExp(`^${escapeRegExp(matcher)}$`, 'i').test(ev)
    : matcher.test(ev);
}

/** Extract JSON-serializable pushes for logging / dashboards. */
export function serialiseCapturedPushes(entries: readonly DataLayerCapturedPush[]): unknown[] {
  return entries.map((e) => e.payload);
}

/**
 * Validates `window.dataLayer` pushes deterministically inside the browser sandbox.
 *
 * Installation registers via {@link Page.addInitScript } so wrappers run before Launch / Tag Manager bootstrappers.
 */
export class DataLayerValidator {
  constructor(private readonly log: Logger = createLogger({ module: 'DataLayerValidator' })) {}

  /** Patch `window.dataLayer.push` to mirror payloads for Playwright inspection. */
  async installInstrumentation(page: Page): Promise<void> {
    await page.addInitScript(
      ({ key }: { key: string }) => {
        const bridge = window as unknown as Record<string, DataLayerCapturedPush[]>;

        window.dataLayer = window.dataLayer || [];
        const dl = window.dataLayer!;
        /** Guard double instrumentation inside same JS realm. */
        const marked = dl as unknown as Record<string, unknown>;
        if (marked.__pwAnalyticsInstrumented === true) return;
        marked.__pwAnalyticsInstrumented = true;

        if (!bridge[key]) bridge[key] = [];

        const originalPush = dl.push.bind(dl);
        dl.push = (...elements: unknown[]) => {
          for (const item of elements) {
            bridge[key].push({
              receivedAtEpochMs: Date.now(),
              payload: item,
            });
          }
          return originalPush(...elements);
        };
      },
      { key: CAPTURE_KEY },
    );

    this.log.info('Installed dataLayer capture instrumentation.', { hook: CAPTURE_KEY });
  }

  async readCaptured(page: Page): Promise<DataLayerCapturedPush[]> {
    const entries = await page.evaluate(
      ({ key }: { key: string }) => {
        const bridge = window as unknown as Record<string, DataLayerCapturedPush[]>;
        const buffer = bridge[key];
        return Array.isArray(buffer) ? buffer : [];
      },
      { key: CAPTURE_KEY },
    );
    return entries;
  }

  /** Raw marketing queue (without hook metadata). */
  async readRawQueue(page: Page): Promise<unknown[]> {
    return page.evaluate(() => window.dataLayer ?? []);
  }

  filterGa4Like(entries: Iterable<DataLayerCapturedPush>): Record<string, unknown>[] {
    const out: Record<string, unknown>[] = [];
    for (const wrap of entries) {
      const root = validateAgainstSchema(dataLayerPushSchema, wrap.payload);
      if (!root.ok) continue;
      if (typeof root.data !== 'object' || root.data === null) continue;

      const obj = root.data as Record<string, unknown>;
      const typed = validateAgainstSchema(dataLayerGa4LikeSchema, obj);
      if (typed.ok) out.push(obj);
    }
    return out;
  }

  evaluateExpectations(
    pushes: Iterable<DataLayerCapturedPush>,
    expectations: readonly DataLayerEventExpectation[],
  ): DataLayerValidationFinding[] {
    const payloadStream = [...pushes].map((p) => p.payload);

    return expectations.map((expectation): DataLayerValidationFinding => {
      const issues: string[] = [];

      if (!expectation.eventNameMatcher && !expectation.payloadSchema && !expectation.predicate) {
        return {
          ok: false,
          expectation,
          matchedPush: undefined,
          issues: ['Expectation must include eventNameMatcher, payloadSchema, and/or predicate.'],
        };
      }

      for (let index = 0; index < payloadStream.length; index += 1) {
        const entry = payloadStream[index];
        const root = validateAgainstSchema(dataLayerPushSchema, entry);

        if (!root.ok) {
          issues.push(`Push #${index + 1} invalid envelope: ${root.errors.join('; ')}`);
          continue;
        }

        const payload = root.data ?? entry;

        if (typeof payload !== 'object' || payload === null) {
          continue;
        }
        const recordPayload = payload as Record<string, unknown>;

        /** Schema-first expectations omitting event matchers (CTA payloads with bespoke shapes). */
        if (!expectation.eventNameMatcher && expectation.payloadSchema) {
          const schemaOnly = expectation.payloadSchema.safeParse(recordPayload);
          if (!schemaOnly.success) {
            continue;
          }
          if (
            expectation.predicate &&
            !expectation.predicate(schemaOnly.data as Record<string, unknown>)
          ) {
            continue;
          }

          return {
            ok: true,
            expectation,
            matchedPush: recordPayload,
            issues: [],
          };
        }

        const hasEventLikeField = typeof recordPayload.event === 'string';

        if (
          expectation.eventNameMatcher &&
          (!hasEventLikeField || !matchesEventName(recordPayload, expectation.eventNameMatcher))
        ) {
          continue;
        }

        if (expectation.payloadSchema) {
          const schemaEnvelope = validateAgainstSchema(
            expectation.payloadSchema,
            recordPayload,
          ) as SchemaValidationOutcome<unknown>;

          if (!schemaEnvelope.ok) {
            issues.push(...schemaEnvelope.errors);
            continue;
          }
        }

        if (expectation.predicate && !expectation.predicate(recordPayload)) {
          issues.push(`Predicate declined push #${index + 1}`);
          continue;
        }

        return {
          ok: true,
          expectation,
          matchedPush: recordPayload,
          issues,
        };
      }

      issues.push('No queued push satisfied expectation');
      return { ok: false, expectation, matchedPush: undefined, issues };
    });
  }

  summarise(findings: DataLayerValidationFinding[]): { ok: boolean; failures: string[] } {
    const failures = findings.filter((f) => !f.ok).flatMap((f) => f.issues);
    return { ok: failures.length === 0, failures };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
