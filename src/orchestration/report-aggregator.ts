// AI Generated Code by Deloitte + Cursor (BEGIN)
/**
 * Normalizes heterogeneous agent artefacts + optional GPT-style RCA payloads.
 */

import type { FailureSignal } from './orchestration-events';

/** Portable validation chunk emitted by any validation agent layer. */
export interface ValidationFinding {
  id: string;
  category: FailureSignal | 'generic';
  severity: 'info' | 'warn' | 'error';
  summary: string;
  passed: boolean;
  evidence?: Record<string, unknown>;
}

export interface StepValidationSlice {
  stepId: string;
  workflowId?: string;
  agentId?: string;
  artifacts: ValidationFinding[];
}

/** Optional hook for enterprise LLM adapters — deterministic JSON RCA contract. */

export interface RootCauseAnalysisEnvelope {
  workflowId: string;
  correlationId: string;
  failedSteps: StepValidationSlice[];
  coverage?: Record<string, unknown>;
}

export type RootCauseSynthesizer = (input: RootCauseAnalysisEnvelope) => Promise<string>;

export interface AggregatedReport {
  correlationId: string;
  workflowId: string;
  generatedAtIso: string;
  steps: StepValidationSlice[];
  health: {
    totalFindings: number;
    failures: number;
    warnings: number;
  };
  rootCauseMarkdown?: string;
}

export interface ReportAggregatorOptions {
  synthesizer?: RootCauseSynthesizer;
}

/** Collects artefacts during workflow execution — thread-safe inside single Node process/worker */

export class ReportAggregator {
  private readonly slices = new Map<string, StepValidationSlice>();

  constructor(
    readonly options: ReportAggregatorOptions = {},
    private readonly reducer?: (
      accumulator: AggregatedReport,
      slice: StepValidationSlice[],
    ) => AggregatedReport,
  ) {}

  /** Merge runtime RCA / summarizer adapters without reallocating aggregator instances. */

  configure(options: Partial<ReportAggregatorOptions>): void {
    Object.assign(this.options as ReportAggregatorOptions, options);
  }

  reset(): void {
    this.slices.clear();
  }

  append(slice: StepValidationSlice): StepValidationSlice {
    const normalized: StepValidationSlice = {
      artifacts: [...slice.artifacts],
      workflowId: slice.workflowId,
      agentId: slice.agentId,
      stepId: slice.stepId,
    };
    this.slices.set(slice.stepId, normalized);
    return normalized;
  }

  mergeInline(slices: Iterable<StepValidationSlice>): StepValidationSlice[] {
    const out: StepValidationSlice[] = [];
    for (const slice of slices) {
      const prev = this.slices.get(slice.stepId)?.artifacts ?? [];
      const merged: StepValidationSlice = {
        stepId: slice.stepId,
        workflowId: slice.workflowId,
        agentId: slice.agentId,
        artifacts: [...prev, ...slice.artifacts],
      };
      this.slices.set(slice.stepId, merged);
      out.push(merged);
    }
    return out;
  }

  snapshots(): StepValidationSlice[] {
    return [...this.slices.values()];
  }

  async finalize(summary: {
    correlationId: string;
    workflowId: string;
    coverage?: Record<string, unknown>;
  }): Promise<AggregatedReport> {
    const steps = this.snapshots();
    let report: AggregatedReport = this.buildEnvelope(
      summary.correlationId,
      summary.workflowId,
      steps,
    );

    if (this.reducer) {
      report = this.reducer(report, steps);
    }

    const failedSteps = steps.filter((step) =>
      step.artifacts.some((m) => !m.passed || m.severity === 'error'),
    );
    const synthesizer = this.options.synthesizer;
    if (synthesizer && failedSteps.length) {
      report = {
        ...report,
        rootCauseMarkdown: await synthesizer({
          workflowId: summary.workflowId,
          correlationId: summary.correlationId,
          coverage: summary.coverage,
          failedSteps,
        }),
      };
    }

    return report;
  }

  private buildEnvelope(
    correlationId: string,
    workflowId: string,
    slices: StepValidationSlice[],
  ): AggregatedReport {
    const totals = slices.flatMap((s) => s.artifacts);

    const failures = totals.filter((f) => !f.passed || f.severity === 'error').length;

    const warnings = totals.filter((f) => f.passed && f.severity === 'warn').length;

    return {
      correlationId,
      workflowId,
      generatedAtIso: new Date().toISOString(),
      steps: slices,
      health: {
        totalFindings: totals.length,
        failures,
        warnings,
      },
    };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
