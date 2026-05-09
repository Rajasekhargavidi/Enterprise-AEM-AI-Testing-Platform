// AI Generated Code by Deloitte + Cursor (BEGIN)

/** Slice for Chart.js coverage pie (values should be percentages or relative weights). */
export interface CoverageSlice {
  readonly label: string;
  readonly value: number;
}

export interface DashboardLinks {
  /** Primary dashboard landing (required for CTAs). */
  readonly overview: string;
  readonly executions?: string;
  readonly traceability?: string;
  readonly seoReport?: string;
  readonly accessibilityReport?: string;
  readonly analyticsReport?: string;
}

export interface KpiChip {
  readonly label: string;
  readonly value: string;
  readonly deltaHint?: string;
  /** When false, deltaHint renders amber (regression posture). */
  readonly positiveTrend?: boolean;
}

export interface ExecutionSummaryRow {
  readonly runId: string;
  readonly suiteName?: string;
  readonly environment: string;
  readonly status: 'passed' | 'failed' | 'flaky' | 'skipped' | 'running';
  readonly durationMs?: number;
  readonly startedAtIso?: string;
}

export interface FailureRow {
  readonly testName: string;
  readonly errorSnippet?: string;
  /** CID reference when embedded via nodemailer (e.g. screenshot-001@notifications). */
  readonly screenshotCid?: string;
}

export interface AiRootCauseBlock {
  readonly hypothesis: string;
  readonly remediation?: string;
  readonly severity?: 'critical' | 'high' | 'medium';
}

export interface DomainScoresBundle {
  readonly accessibility?: { readonly wcagAaPct?: number; readonly violations?: number };
  readonly seo?: { readonly score?: number; readonly regressions?: number };
  readonly analytics?: { readonly matchRatePct?: number; readonly gaps?: number };
}

export interface DurationStats {
  readonly p50Ms?: number;
  readonly p95Ms?: number;
  readonly meanMs?: number;
}

export interface ScreenshotAttachmentSpec {
  readonly buffer: Buffer;
  readonly cid: string;
  readonly filename?: string;
}

/** Full telemetry package for nightly / post-run executive digests. */
export interface ExecutionSummaryEmailInput {
  readonly subject: string;
  readonly to: string | readonly string[];
  readonly cc?: readonly string[];
  readonly previewText?: string;
  readonly kpis: readonly KpiChip[];
  readonly executions: readonly ExecutionSummaryRow[];
  readonly failures?: readonly FailureRow[];
  readonly aiBlocks?: readonly AiRootCauseBlock[];
  readonly domains?: DomainScoresBundle;
  readonly coverage?: readonly CoverageSlice[];
  readonly durationStats?: DurationStats;
  /** Extra inline images beyond failure rows (PNG/JPEG buffers). */
  readonly screenshots?: readonly ScreenshotAttachmentSpec[];
  readonly links: DashboardLinks;
}

/** Paged escalation when gates fail fast. */
export interface FailureAlertEmailInput {
  readonly subject: string;
  readonly to: string | readonly string[];
  readonly cc?: readonly string[];
  readonly previewText?: string;
  readonly runId: string;
  readonly environment?: string;
  readonly failedTests: readonly FailureRow[];
  readonly aiBlocks?: readonly AiRootCauseBlock[];
  readonly links: DashboardLinks;
  /** Inline screenshot buffers referenced by `FailureRow.screenshotCid`. */
  readonly evidenceAttachments?: readonly ScreenshotAttachmentSpec[];
}

export interface SentEmailResult {
  readonly messageId?: string;
  readonly accepted: readonly string[];
  readonly rejected: readonly string[];
}

// AI Generated Code by Deloitte + Cursor (END)
