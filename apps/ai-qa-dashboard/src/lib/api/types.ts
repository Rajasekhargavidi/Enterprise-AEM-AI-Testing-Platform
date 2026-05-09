// AI Generated Code by Deloitte + Cursor (BEGIN)

export type ExecutionStatus =
  | "queued"
  | "running"
  | "passed"
  | "failed"
  | "skipped"
  | "flaky";

export interface LiveExecutionSummary {
  runId: string;
  name: string;
  environment: string;
  status: ExecutionStatus;
  progressPct: number;
  startedAt: string;
  updatedAt: string;
  orchestrator?: string;
}

export interface DashboardSummary {
  executionsTotal: number;
  passRatePct: number;
  avgDurationMin: number;
  openCriticalDefects: number;
  lastSyncIso: string;
}

export interface ReportDomainScores {
  seo: { score: number; regressions: number; detailsUrl: string };
  analytics: { matchRatePct: number; gaps: number; detailsUrl: string };
  accessibility: { violations: number; wcagAaPct: number; detailsUrl: string };
  visual: { figmaDriftPct: number; flakyPixels: number; detailsUrl: string };
}

export interface AiRootCause {
  id: string;
  severity: "critical" | "high" | "medium";
  fingerprint: string;
  hypothesis: string;
  corroboratingSignals: string[];
  suggestedRemediation: string;
}

export interface TraceabilityRow {
  requirementId: string;
  epic: string;
  testCases: number;
  lastPassIso: string;
  coveragePct: number;
}

// AI Generated Code by Deloitte + Cursor (END)
