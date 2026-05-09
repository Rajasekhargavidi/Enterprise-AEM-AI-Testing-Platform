// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Declarative workflow engine: topological waves with bounded parallelism and DAG-safe scheduling.
 */

import type { AgentRegistry } from './agent-registry';
import type { ExecutionContext } from './execution-context';
import type { HookRegistry } from './execution-hooks';
import type { FailureManager, RetryPolicy, SelfHealLocatorPolicy } from './failure-manager';
import type { OrchestrationEventBus, StepLifecycleOutcome } from './orchestration-events';
import type { ReportAggregator, ValidationFinding } from './report-aggregator';

async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const envelope: R[] = new Array(items.length);
  if (!items.length) return envelope;

  type JobSpec = readonly [number, T];
  const backlog: JobSpec[] = items.map((item, index) => [index, item] as const);
  const workers = Math.max(1, Math.min(limit, items.length));

  const launchWorker = async () => {
    while (backlog.length) {
      const jobTuple = backlog.shift();
      if (!jobTuple) return;
      const [slot, payload] = jobTuple;
      envelope[slot] = await worker(payload);
    }
  };

  await Promise.all(Array.from({ length: workers }, () => launchWorker()));
  return envelope;
}

export type ManualStepRunner = (ctx: ExecutionContext) => Promise<unknown>;

export interface WorkflowPlan {
  id: string;
  metadata?: Record<string, unknown>;
  steps: readonly WorkflowStep[];
}

export interface WorkflowStep {
  id: string;
  agentId?: string;
  dependsOn?: readonly string[];
  when?: (ctx: ExecutionContext) => boolean;
  retry?: RetryPolicy;
  locatorHeal?: SelfHealLocatorPolicy;
  maxLocatorHeals?: number;
  inputMapper?: (ctx: ExecutionContext) => Record<string, unknown>;
  runner?: ManualStepRunner;
  findings?: (params: { ctx: ExecutionContext; result: unknown }) => ValidationFinding[];
}

export interface StepExecutionReceipt {
  stepId: string;
  agentId?: string;
  outcome: StepLifecycleOutcome;
  durationMs: number;
  attempts?: number;
  output?: unknown;
  errorSnippet?: string;
}

export interface WorkflowExecutionResult {
  correlationId: string;
  workflowId: string;
  succeeded: boolean;
  failedStepIds: string[];
  skippedStepIds: string[];
  receipts: StepExecutionReceipt[];
  waveCount: number;
}

export interface WorkflowEngineOptions {
  maxParallel?: number;
  failFast?: boolean;
}

export interface WorkflowValidationIssue {
  type: 'missingDependency' | 'duplicateId' | 'invalidAgentBridge';
  details: string;
}

export interface WorkflowInspection {
  valid: boolean;
  issues: WorkflowValidationIssue[];
}

export class WorkflowCycleError extends Error {
  readonly pendingSteps: readonly string[];

  constructor(pendingSteps: readonly string[]) {
    super('Workflow cannot progress — cyclic graph or stalled dependencies.');
    this.name = 'WorkflowCycleError';
    this.pendingSteps = pendingSteps;
  }
}

function receiptForStep(
  receipts: readonly StepExecutionReceipt[],
  stepId: string,
): StepExecutionReceipt | undefined {
  return receipts.find((entry) => entry.stepId === stepId);
}

function hasReceipt(receipts: readonly StepExecutionReceipt[], stepId: string): boolean {
  return receipts.some((entry) => entry.stepId === stepId);
}

export class WorkflowEngine {
  constructor(
    private readonly deps: {
      registry: AgentRegistry;
      hooks?: HookRegistry;
      failures?: FailureManager;
      events?: OrchestrationEventBus;
      reports?: ReportAggregator;
      options?: WorkflowEngineOptions;
    },
  ) {}

  inspect(plan: WorkflowPlan): WorkflowInspection {
    const seenIds = new Set<string>();
    const issues: WorkflowValidationIssue[] = [];

    plan.steps.forEach((step) => {
      if (seenIds.has(step.id)) {
        issues.push({ type: 'duplicateId', details: step.id });
      }
      seenIds.add(step.id);
    });

    plan.steps.forEach((step) => {
      step.dependsOn?.forEach((dependencyId) => {
        if (!plan.steps.some((candidate) => candidate.id === dependencyId)) {
          issues.push({
            type: 'missingDependency',
            details: `Step '${step.id}' depends on unresolved '${dependencyId}'`,
          });
        }
      });
    });

    plan.steps.forEach((step) => {
      const hasExecutor = typeof step.runner === 'function' || typeof step.agentId === 'string';
      if (!hasExecutor) {
        issues.push({
          type: 'invalidAgentBridge',
          details: `Step '${step.id}' needs runner() or agentId`,
        });
        return;
      }
      if (step.agentId && !this.deps.registry.has(step.agentId)) {
        issues.push({
          type: 'invalidAgentBridge',
          details: `Agent '${step.agentId}' not registered`,
        });
      }
    });

    return { issues, valid: issues.length === 0 };
  }

  async run(plan: WorkflowPlan, ctx: ExecutionContext): Promise<WorkflowExecutionResult> {
    const inspection = this.inspect(plan);
    if (!inspection.valid) {
      throw new Error(
        `Workflow '${plan.id}' failed validation (${inspection.issues.length} issues)`,
      );
    }

    const hooks = this.deps.hooks;
    const events = this.deps.events;
    const failures = this.deps.failures;
    const reports = this.deps.reports;

    ctx.workflowId = plan.id;

    await hooks?.invoke('beforeWorkflow', {
      correlationId: ctx.correlationId,
      workflowId: plan.id,
      ctx,
      meta: plan.metadata ?? {},
    });

    events?.emit('orchestration:started', {
      correlationId: ctx.correlationId,
      workflowId: plan.id,
    });

    const catalog = new Map(plan.steps.map((step) => [step.id, step]));
    const receipts: StepExecutionReceipt[] = [];
    const completedOk = new Set<string>();
    let waveIndex = 0;
    let abort = false;

    while (!abort) {
      await propagateSkipsUntilStable(events, ctx.correlationId, plan.id, catalog, receipts);

      const pending = plan.steps.map((s) => s.id).filter((id) => !hasReceipt(receipts, id));
      if (!pending.length) break;

      waveIndex += 1;
      await hooks?.invoke('beforeLayer', {
        correlationId: ctx.correlationId,
        workflowId: plan.id,
        ctx,
        meta: { layerIndex: waveIndex },
      });

      const runnable = pending.filter((stepId) => {
        const node = catalog.get(stepId);
        if (!node) return false;
        const deps = node.dependsOn ?? [];
        return deps.every((depId) => completedOk.has(depId));
      });

      if (!runnable.length) {
        throw new WorkflowCycleError(pending);
      }

      events?.emit('orchestration:layer:start', {
        correlationId: ctx.correlationId,
        workflowId: plan.id,
        layerIndex: waveIndex,
        stepIds: runnable,
      });

      const layerStartedAt = Date.now();
      const maxParallel = Math.max(1, this.deps.options?.maxParallel ?? 8);

      const waveReceipts = await mapPool(runnable, maxParallel, (stepId) =>
        this.executeStep(plan.id, ctx, catalog.get(stepId)!, hooks, failures, events, reports),
      );

      waveReceipts.forEach((receipt) => {
        receipts.push(receipt);
        ctx.bumpStep(receipt.stepId);
        if (receipt.outcome === 'passed') {
          completedOk.add(receipt.stepId);
        }
      });

      const waveFailed = waveReceipts.some((r) => r.outcome === 'failed');
      if (waveFailed && this.deps.options?.failFast) {
        abort = true;
      }

      events?.emit('orchestration:layer:end', {
        correlationId: ctx.correlationId,
        workflowId: plan.id,
        layerIndex: waveIndex,
        stepIds: runnable,
        durationMs: Date.now() - layerStartedAt,
      });

      await hooks?.invoke('afterLayer', {
        correlationId: ctx.correlationId,
        workflowId: plan.id,
        ctx,
        meta: { layerIndex: waveIndex },
      });
    }

    const failedReceipts = receipts.filter((entry) => entry.outcome === 'failed');
    const skippedReceipts = receipts.filter((entry) => entry.outcome === 'skipped');
    const succeeded = failedReceipts.length === 0;

    await hooks?.invoke('afterWorkflow', {
      correlationId: ctx.correlationId,
      workflowId: plan.id,
      ctx,
      meta: { succeeded },
    });

    events?.emit('orchestration:finished', {
      correlationId: ctx.correlationId,
      workflowId: plan.id,
      succeeded,
      failedStepIds: failedReceipts.map((entry) => entry.stepId),
    });

    return {
      correlationId: ctx.correlationId,
      workflowId: plan.id,
      succeeded,
      failedStepIds: failedReceipts.map((entry) => entry.stepId),
      skippedStepIds: skippedReceipts.map((entry) => entry.stepId),
      receipts,
      waveCount: waveIndex,
    };
  }

  private formatErrorSnippet(error: unknown): string {
    if (error instanceof Error) return `${error.name}: ${error.message}`;
    return String(error ?? 'unknown-error');
  }

  private async executeStep(
    workflowId: string,
    ctx: ExecutionContext,
    blueprint: WorkflowStep,
    hooks: HookRegistry | undefined,
    failures: FailureManager | undefined,
    events: OrchestrationEventBus | undefined,
    reports: ReportAggregator | undefined,
  ): Promise<StepExecutionReceipt> {
    if (!(blueprint.when?.(ctx) ?? true)) {
      const skipReason = 'Skipped by workflow predicate.';
      emitStepSkipped(events, ctx.correlationId, workflowId, blueprint.id, skipReason);
      return {
        stepId: blueprint.id,
        agentId: blueprint.agentId,
        outcome: 'skipped',
        attempts: 0,
        durationMs: 0,
        errorSnippet: skipReason,
      };
    }

    const startedAt = Date.now();
    const attemptCap = blueprint.retry?.maxAttempts ?? 1;

    emitStepStart(events, ctx.correlationId, workflowId, blueprint, 1);

    await hooks?.invoke('beforeStep', {
      correlationId: ctx.correlationId,
      workflowId,
      ctx,
      stepId: blueprint.id,
      agentId: blueprint.agentId,
    });

    const runnerBody = (): Promise<unknown> => {
      if (typeof blueprint.runner === 'function') {
        return blueprint.runner(ctx);
      }
      if (blueprint.agentId) {
        ctx.bumpAgent(blueprint.agentId);
        return this.deps.registry
          .resolve(blueprint.agentId)
          .run(ctx, blueprint.inputMapper?.(ctx) ?? {});
      }
      throw new Error(`Executable body missing on step '${blueprint.id}'`);
    };

    try {
      const output =
        failures != null
          ? await failures.invokeWithPolicies(
              ctx,
              {
                correlationId: ctx.correlationId,
                workflowId,
                stepId: blueprint.id,
              },
              {
                retry: blueprint.retry,
                locatorHeal: blueprint.locatorHeal,
                maxLocatorHeals: blueprint.maxLocatorHeals,
              },
              runnerBody,
            )
          : await runnerBody();

      const findingsPack = blueprint.findings?.({ ctx, result: output }) ?? [
        {
          id: `${blueprint.id}:summary`,
          category: 'generic' as const,
          severity: 'info' as const,
          summary: `Step '${blueprint.id}' completed`,
          passed: true,
        },
      ];

      reports?.mergeInline([
        {
          stepId: blueprint.id,
          workflowId,
          agentId: blueprint.agentId,
          artifacts: findingsPack,
        },
      ]);

      const durationMs = Date.now() - startedAt;

      await hooks?.invoke('afterStep', {
        correlationId: ctx.correlationId,
        workflowId,
        ctx,
        stepId: blueprint.id,
        agentId: blueprint.agentId,
        meta: { output },
      });

      emitStepEnd(
        events,
        ctx.correlationId,
        workflowId,
        blueprint,
        'passed',
        durationMs,
        attemptCap,
      );

      return {
        stepId: blueprint.id,
        agentId: blueprint.agentId,
        outcome: 'passed',
        attempts: attemptCap,
        durationMs,
        output,
      };
    } catch (error: unknown) {
      const durationMs = Date.now() - startedAt;

      await hooks?.invoke('onFailure', {
        correlationId: ctx.correlationId,
        workflowId,
        ctx,
        stepId: blueprint.id,
        agentId: blueprint.agentId,
        error,
      });

      emitStepEnd(
        events,
        ctx.correlationId,
        workflowId,
        blueprint,
        'failed',
        durationMs,
        attemptCap,
      );

      return {
        stepId: blueprint.id,
        agentId: blueprint.agentId,
        outcome: 'failed',
        attempts: attemptCap,
        durationMs,
        errorSnippet: this.formatErrorSnippet(error),
      };
    }
  }
}

async function propagateSkipsUntilStable(
  events: OrchestrationEventBus | undefined,
  correlationId: string,
  workflowId: string,
  catalog: ReadonlyMap<string, WorkflowStep>,
  receipts: StepExecutionReceipt[],
): Promise<void> {
  let progress = true;

  while (progress) {
    progress = false;
    const finalized = new Set(receipts.map((receiptEntry) => receiptEntry.stepId));

    for (const [stepId, node] of catalog.entries()) {
      if (finalized.has(stepId)) continue;

      const parents = node.dependsOn ?? [];
      const blockedBy = parents.find((parentId) => {
        const snapshot = receiptForStep(receipts, parentId);
        return snapshot?.outcome === 'failed' || snapshot?.outcome === 'skipped';
      });

      if (blockedBy === undefined) continue;

      const reason = `Blocked upstream — '${blockedBy}' failed or skipped.`;
      emitStepSkipped(events, correlationId, workflowId, stepId, reason);

      receipts.push({
        stepId,
        agentId: node.agentId,
        outcome: 'skipped',
        durationMs: 0,
        attempts: 0,
        errorSnippet: reason,
      });

      progress = true;
      finalized.add(stepId);
    }
  }
}

function emitStepStart(
  bus: OrchestrationEventBus | undefined,
  correlationId: string,
  workflowId: string,
  blueprint: WorkflowStep,
  attempt: number,
): void {
  bus?.emit('step:start', {
    correlationId,
    workflowId,
    stepId: blueprint.id,
    agentId: blueprint.agentId,
    attempt,
  });
}

function emitStepEnd(
  bus: OrchestrationEventBus | undefined,
  correlationId: string,
  workflowId: string,
  blueprint: WorkflowStep,
  outcome: StepLifecycleOutcome,
  durationMs: number,
  attempts: number,
): void {
  bus?.emit('step:end', {
    correlationId,
    workflowId,
    stepId: blueprint.id,
    agentId: blueprint.agentId,
    outcome,
    durationMs,
    attempts,
  });
}

function emitStepSkipped(
  bus: OrchestrationEventBus | undefined,
  correlationId: string,
  workflowId: string,
  stepId: string,
  reason: string,
): void {
  bus?.emit('step:skipped', { correlationId, workflowId, stepId, reason });
}

export { receiptForStep, hasReceipt };

// AI Generated Code by Deloitte + Cursor (END)
