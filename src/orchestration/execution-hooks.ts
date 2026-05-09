// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Lightweight hook façade for injecting enterprise observability, metrics, and safeguards.
 */

import type { ExecutionContext } from './execution-context';

/** Supported hook phases — extend by wrapping `HookFn` payloads in `meta`. */
export type HookPhase =
  | 'beforeWorkflow'
  | 'afterWorkflow'
  | 'beforeLayer'
  | 'afterLayer'
  | 'beforeStep'
  | 'afterStep'
  | 'onFailure';

export interface HookPayload {
  workflowId: string;
  correlationId: string;
  ctx: ExecutionContext;
  meta?: Record<string, unknown>;
  stepId?: string;
  agentId?: string;
  attempt?: number;
  error?: unknown;
}

export type HookFn = (payload: HookPayload) => Promise<void> | void;

export class HookRegistry {
  private readonly ledger = new Map<HookPhase, HookFn[]>();

  add(phase: HookPhase, listener: HookFn): () => void {
    const next = [...(this.ledger.get(phase) ?? []), listener];
    this.ledger.set(phase, next);
    return () => this.removeExact(phase, listener);
  }

  private removeExact(phase: HookPhase, target: HookFn): void {
    const current = this.ledger.get(phase) ?? [];
    this.ledger.set(
      phase,
      current.filter((entry) => entry !== target),
    );
  }

  async invoke(phase: HookPhase, payload: HookPayload): Promise<void> {
    const runners = [...(this.ledger.get(phase) ?? [])];
    for (const runner of runners) {
      await runner(payload);
    }
  }
}

// AI Generated Code by Deloitte + Cursor (END)
