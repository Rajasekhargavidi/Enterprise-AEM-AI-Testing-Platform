// AI Generated Code by Deloitte + Cursor (BEGIN)

export type FailureSignal =
  | 'locator'
  | 'assertion'
  | 'timeout'
  | 'navigation'
  | 'network'
  | 'analytics'
  | 'accessibility'
  | 'seo'
  | 'visual'
  | 'publish'
  | 'author'
  | 'authentication'
  | 'unknown';

export type StepLifecycleOutcome = 'passed' | 'failed' | 'skipped';

export type OrchestrationEventMap = {
  'orchestration:started': { correlationId: string; workflowId: string };
  'orchestration:finished': {
    correlationId: string;
    workflowId: string;
    succeeded: boolean;
    failedStepIds: readonly string[];
  };
  'orchestration:layer:start': {
    correlationId: string;
    workflowId: string;
    layerIndex: number;
    stepIds: readonly string[];
  };
  'orchestration:layer:end': {
    correlationId: string;
    workflowId: string;
    layerIndex: number;
    stepIds: readonly string[];
    durationMs: number;
  };
  'step:start': {
    correlationId: string;
    workflowId: string;
    stepId: string;
    agentId?: string;
    attempt: number;
  };
  'step:end': {
    correlationId: string;
    workflowId: string;
    stepId: string;
    agentId?: string;
    outcome: StepLifecycleOutcome;
    durationMs: number;
    attempts: number;
  };
  'step:skipped': {
    correlationId: string;
    workflowId: string;
    stepId: string;
    reason: string;
  };
  'failure:classified': {
    correlationId: string;
    stepId?: string;
    classification: FailureSignal;
    actionable: boolean;
  };
  'selfHeal:attempt': {
    correlationId: string;
    stepId: string;
  };
  'selfHeal:complete': {
    correlationId: string;
    stepId: string;
    healed: boolean;
    detail?: string;
  };
};

export type OrchestrationChannel = keyof OrchestrationEventMap;

export type OrchestrationSubscriber<K extends OrchestrationChannel = OrchestrationChannel> = (
  envelope: OrchestrationEventMap[K],
) => void;

export class OrchestrationEventBus {
  private ledger = new Map<OrchestrationChannel, OrchestrationSubscriber[]>();

  subscribe<K extends OrchestrationChannel>(
    chan: K,
    subscriber: OrchestrationSubscriber<K>,
  ): () => void {
    const typed = subscriber as OrchestrationSubscriber;
    const next = [...(this.ledger.get(chan) ?? []), typed];
    this.ledger.set(chan, next);
    return () => {
      const current = this.ledger.get(chan) ?? [];
      this.ledger.set(
        chan,
        current.filter((entry) => entry !== typed),
      );
    };
  }

  emit<K extends OrchestrationChannel>(chan: K, envelope: OrchestrationEventMap[K]): void {
    this.ledger
      .get(chan)
      ?.forEach((sink) => sink(envelope as OrchestrationEventMap[K & keyof OrchestrationEventMap]));
  }

  reset(): void {
    this.ledger.clear();
  }
}

// AI Generated Code by Deloitte + Cursor (END)
