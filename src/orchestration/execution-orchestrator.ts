// AI Generated Code by Deloitte + Cursor (BEGIN)

import { HookRegistry } from './execution-hooks';
import { FailureManager } from './failure-manager';
import { OrchestrationEventBus } from './orchestration-events';
import {
  ReportAggregator,
  type AggregatedReport,
  type RootCauseSynthesizer,
} from './report-aggregator';
import {
  WorkflowEngine,
  type WorkflowExecutionResult,
  type WorkflowEngineOptions,
  type WorkflowPlan,
} from './workflow-engine';

import type { AgentRegistry } from './agent-registry';
import type { ExecutionContext } from './execution-context';

export interface ProvisionedOrchestration {
  registry: AgentRegistry;
  hooks: HookRegistry;
  failures: FailureManager;
  reports: ReportAggregator;
  events: OrchestrationEventBus;
  engineDefaults?: WorkflowEngineOptions;
}

export interface OrchestrationProvisioningInput {
  registry: AgentRegistry;
  hooks?: HookRegistry;
  failures?: FailureManager;
  reports?: ReportAggregator;
  events?: OrchestrationEventBus;
  engineDefaults?: WorkflowEngineOptions;
}

/** Shared wiring for AEM harnesses — every dependency can be mocked or tenant-scoped. */

export function provisionOrchestration(
  input: OrchestrationProvisioningInput,
): ProvisionedOrchestration {
  const events = input.events ?? new OrchestrationEventBus();
  const failures = input.failures ?? new FailureManager(events);
  const reports = input.reports ?? new ReportAggregator();
  const hooks = input.hooks ?? new HookRegistry();

  return {
    registry: input.registry,
    hooks,
    failures,
    reports,
    events,
    engineDefaults: input.engineDefaults,
  };
}

export interface RunWorkflowOptions {
  failFast?: boolean;
  maxParallelSteps?: number;
  attachCoverage?: boolean;
}

export interface WorkflowDeliverySet {
  run: WorkflowExecutionResult;
  report: AggregatedReport;
}

/** Thin façade bridging registry + workflow DSL + RCA surfaces. */

export class ExecutionOrchestrator {
  private readonly fabric: ProvisionedOrchestration;

  constructor(input: ProvisionedOrchestration) {
    this.fabric = input;
  }

  static provision(input: OrchestrationProvisioningInput): ExecutionOrchestrator {
    return new ExecutionOrchestrator(provisionOrchestration(input));
  }

  attachRootCauseSynthesizer(synthesizer: RootCauseSynthesizer): void {
    this.fabric.reports.configure({ synthesizer });
  }

  get events(): OrchestrationEventBus {
    return this.fabric.events;
  }

  get hooks(): HookRegistry {
    return this.fabric.hooks;
  }

  get registry(): AgentRegistry {
    return this.fabric.registry;
  }

  resetReporting(): void {
    this.fabric.reports.reset();
  }

  async runWorkflow(
    blueprint: WorkflowPlan,
    ctx: ExecutionContext,
    opts: RunWorkflowOptions = {},
  ): Promise<WorkflowDeliverySet> {
    const coordinator = new WorkflowEngine({
      registry: this.fabric.registry,
      hooks: this.fabric.hooks,
      failures: this.fabric.failures,
      events: this.fabric.events,
      reports: this.fabric.reports,
      options: {
        ...this.fabric.engineDefaults,
        maxParallel: opts.maxParallelSteps ?? this.fabric.engineDefaults?.maxParallel,
        failFast: opts.failFast ?? this.fabric.engineDefaults?.failFast,
      },
    });

    const workflowTrace = await coordinator.run(blueprint, ctx);
    const coveragePayload =
      opts.attachCoverage === false
        ? undefined
        : {
            steps: ctx.coverage.stepHits,
            agents: ctx.coverage.agentHits,
          };

    const report = await this.fabric.reports.finalize({
      correlationId: ctx.correlationId,
      workflowId: blueprint.id,
      coverage: coveragePayload,
    });

    return { run: workflowTrace, report };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
