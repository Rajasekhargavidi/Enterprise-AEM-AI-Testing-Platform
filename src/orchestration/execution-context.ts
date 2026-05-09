// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Correlation-scoped context shared across agents in one orchestrated run.
 */

import type { Page } from '@playwright/test';
import type { Logger } from '@utils/logger';

/** Result persisted after locator self-heal (selector usable by Playwright). */
export interface LocatorHealSnapshot {
  selector: string;
  healedAt: number;
  intent?: string;
}

/** Arbitrary KV attachments (tokens, URL slugs, feature flags). */
export type ExecutionKv = Record<string, unknown>;

export interface ExecutionCoverage {
  stepHits: Record<string, number>;
  agentHits: Record<string, number>;
}

export interface ExecutionContextOptions {
  correlationIdPrefix?: string;
  log?: Logger | null;
  initialKv?: ExecutionKv;
}

export class ExecutionContext {
  readonly correlationId: string;

  readonly startedAt: number;

  workflowId = '';

  runId = '';

  readonly kv: ExecutionKv;

  readonly coverage: ExecutionCoverage;

  readonly locatorHeals: Map<string, LocatorHealSnapshot>;

  readonly page?: Page | null;

  private readonly logger: Logger | null;

  constructor(page: Page | null | undefined, opts: ExecutionContextOptions = {}) {
    this.page = page ?? undefined;
    const seed = opts.correlationIdPrefix ?? 'orc';
    this.correlationId = `${seed}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 11)}`;
    this.startedAt = Date.now();
    this.kv = { ...(opts.initialKv ?? {}) };
    this.coverage = {
      stepHits: Object.create(null) as Record<string, number>,
      agentHits: Object.create(null) as Record<string, number>,
    };
    this.locatorHeals = new Map();
    this.logger = opts.log === undefined ? null : opts.log;
  }

  childLogger(bindings: Record<string, unknown>): Logger | null {
    if (!this.logger?.child) {
      return this.logger;
    }
    return this.logger.child({
      correlationId: this.correlationId,
      workflowId: this.workflowId,
      runId: this.runId,
      ...bindings,
    });
  }

  bumpStep(stepId: string): void {
    const cur = this.coverage.stepHits[stepId];
    this.coverage.stepHits[stepId] = (cur ?? 0) + 1;
  }

  bumpAgent(agentId: string): void {
    const cur = this.coverage.agentHits[agentId];
    this.coverage.agentHits[agentId] = (cur ?? 0) + 1;
  }

  setKv<K extends keyof ExecutionKv & string>(key: K, value: ExecutionKv[K]): void {
    this.kv[key] = value;
  }

  getKv<T>(key: string): T | undefined {
    return this.kv[key] as T | undefined;
  }

  fork(partialKv?: ExecutionKv): ExecutionContext {
    const forked = new ExecutionContext(this.page ?? null, {
      correlationIdPrefix: `${this.correlationId}:fork`,
      log: this.logger ?? undefined,
      initialKv: { ...this.kv, ...(partialKv ?? {}) },
    });
    forked.workflowId = this.workflowId;
    forked.runId = this.runId;
    forked.coverage.stepHits = { ...this.coverage.stepHits };
    forked.coverage.agentHits = { ...this.coverage.agentHits };
    for (const [key, snapshot] of this.locatorHeals.entries()) {
      forked.locatorHeals.set(key, snapshot);
    }
    return forked;
  }
}

// AI Generated Code by Deloitte + Cursor (END)
