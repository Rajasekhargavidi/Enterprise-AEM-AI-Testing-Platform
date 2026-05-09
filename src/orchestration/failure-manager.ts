// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Intelligent failure taxonomy, deterministic retries, and Playwright locator self-healing hooks.
 */

import {
  LocatorHealer,
  extractErrorSnippet,
  isLikelyLocatorFailure,
} from '@ai/healing/locator-healer';
import { sleep } from '@utils/helpers';

import type { ExecutionContext } from './execution-context';
import type { OrchestrationEventBus, FailureSignal } from './orchestration-events';

export interface RetryPolicy {
  maxAttempts: number;
  baseDelayMs: number;
  exponential?: boolean;
}

export interface SelfHealLocatorPolicy {
  enabled?: boolean;
  blueprintSelector: string;
  intent?: string;
}

export function classifyFailure(err: unknown): FailureSignal {
  const text = extractErrorSnippet(err).toLowerCase();

  if (text.includes('auth') || text.includes('credential') || text.includes('permission'))
    return 'authentication';
  if (text.includes('author') || text.includes('experience fragment')) return 'author';
  if (text.includes('publisher') || text.includes('dispatcher')) return 'publish';
  if (
    ['waiting for locator', 'strict mode violation', 'locator:', 'element is not attached'].some(
      (n) => text.includes(n),
    )
  ) {
    return 'locator';
  }
  if (text.includes('expect(') || text.includes('AssertionError')) return 'assertion';
  if (text.includes('goto') || text.includes('navigation')) return 'navigation';
  if (text.includes('net::')) return 'network';
  if (text.includes('data layer') || text.includes('datalayer')) return 'analytics';
  if (['wcag', 'arialabel', 'accessibility violation', '@axe-core'].some((n) => text.includes(n))) {
    return 'accessibility';
  }
  if (text.includes('meta') || text.includes('canonical')) return 'seo';
  if (text.includes('pixelmatch') || text.includes('baseline')) return 'visual';
  if (text.includes('timeout')) return 'timeout';
  return 'unknown';
}

export class FailureManager {
  constructor(private readonly events?: OrchestrationEventBus | null) {}

  classify(err: unknown): FailureSignal {
    return classifyFailure(err);
  }

  actionable(signal: FailureSignal): boolean {
    return signal !== 'unknown';
  }

  private delayFor(policy: RetryPolicy, attemptZeroIndexed: number): number {
    if (policy.exponential) return policy.baseDelayMs * 2 ** attemptZeroIndexed;
    return policy.baseDelayMs;
  }

  /**
   * Runs `runner` applying retry + optional locator heal orchestration telemetry.
   * Pass `workflowId/stepId/correlationId` for rich event payloads.
   */
  async invokeWithPolicies<T>(
    ctx: ExecutionContext,
    telemetry: {
      workflowId: string;
      correlationId: string;
      stepId: string;
    },
    hooks: {
      retry?: RetryPolicy;
      locatorHeal?: SelfHealLocatorPolicy;
      maxLocatorHeals?: number;
    },
    runner: () => Promise<T>,
  ): Promise<T> {
    const retry = hooks.retry ?? { maxAttempts: 1, baseDelayMs: 0 };

    const healBudgetTotal = hooks.maxLocatorHeals ?? 1;

    let nonHealFailures = 0;
    let healsConsumed = 0;
    let lastError: unknown;

    let shouldContinue = true;

    while (shouldContinue) {
      try {
        return await runner();
      } catch (err) {
        lastError = err;
        const classification = this.classify(err);

        this.events?.emit('failure:classified', {
          correlationId: telemetry.correlationId,
          stepId: telemetry.stepId,
          classification,
          actionable: this.actionable(classification),
        });

        const locatorPolicy = hooks.locatorHeal;

        const canHeal =
          Boolean(locatorPolicy?.enabled ?? true) &&
          classification === 'locator' &&
          !!ctx.page &&
          healsConsumed < healBudgetTotal &&
          Boolean(locatorPolicy);

        if (canHeal && locatorPolicy && isLikelyLocatorFailure(err)) {
          this.events?.emit('selfHeal:attempt', {
            correlationId: telemetry.correlationId,
            stepId: telemetry.stepId,
          });

          healsConsumed += 1;

          try {
            const heal = await LocatorHealer.heal({
              page: ctx.page as NonNullable<ExecutionContext['page']>,
              brokenSelector: locatorPolicy.blueprintSelector,
              intent:
                locatorPolicy.intent ??
                `Recover orchestration step ${telemetry.stepId} after Playwright locator failure`,
              error: err,
            });

            ctx.locatorHeals.set(locatorPolicy.blueprintSelector, {
              selector: heal.locatorString ?? locatorPolicy.blueprintSelector,
              healedAt: Date.now(),
              intent: locatorPolicy.intent ?? telemetry.stepId,
            });

            this.events?.emit('selfHeal:complete', {
              correlationId: telemetry.correlationId,
              stepId: telemetry.stepId,
              healed: heal.healed,
              detail: heal.rationale ?? heal.strategiesAttempted.join('|'),
            });
          } catch (healErr) {
            this.events?.emit('selfHeal:complete', {
              correlationId: telemetry.correlationId,
              stepId: telemetry.stepId,
              healed: false,
              detail: extractErrorSnippet(healErr),
            });
          }

          continue;
        }

        nonHealFailures += 1;
        if (nonHealFailures >= retry.maxAttempts) {
          shouldContinue = false;
          break;
        }
        await sleep(this.delayFor(retry, nonHealFailures - 1));
      }
    }

    throw (
      lastError ?? new Error('FailureManager.invokeWithPolicies terminated without runner output')
    );
  }
}

// AI Generated Code by Deloitte + Cursor (END)
