// AI Generated Code by Deloitte + Cursor (BEGIN)

import type {
  AiRootCause,
  DashboardSummary,
  LiveExecutionSummary,
  ReportDomainScores,
  TraceabilityRow,
} from "@/lib/api/types";

import {
  fetchAiRootCausesMock,
  fetchCoverageRowsMock,
  fetchDashboardSummaryMock,
  fetchLiveSummaryMock,
  fetchReportScoresMock,
  fetchTraceabilityMock,
} from "@/lib/services/dashboard-aggregator";

export interface HydratedLivePayload {
  executions: LiveExecutionSummary[];
  dashboard: Pick<DashboardSummary, "lastSyncIso">;
}

/** Prefer PostgreSQL when `DATABASE_URL` is set and Prisma is healthy; otherwise mock. */
async function prismaModule() {
  /** Opt out explicitly when DATABASE_URL exists but Postgres is unreachable (e.g., CI/next build laptops). */
  if (process.env.DISABLE_DASHBOARD_POSTGRES === "true") return null;
  if (!process.env.DATABASE_URL) return null;
  try {
    return await import("@/lib/db/prisma");
  } catch {
    return null;
  }
}

export async function fetchDashboardSummaryHydrated(): Promise<DashboardSummary> {
  const base = await fetchDashboardSummaryMock();
  const mod = await prismaModule();
  if (!mod?.prisma) return base;
  try {
    const total = await mod.prisma.testExecution.count();
    const lastRow = await mod.prisma.testExecution.findFirst({
      orderBy: { startedAt: "desc" },
      select: { startedAt: true },
    });
    return {
      ...base,
      executionsTotal: total > 0 ? total : base.executionsTotal,
      lastSyncIso: lastRow?.startedAt?.toISOString() ?? base.lastSyncIso,
    };
  } catch {
    return base;
  }
}

export async function fetchLiveExecutionsHydrated(): Promise<HydratedLivePayload> {
  const executions = await fetchLiveSummaryMock();
  const summary = await fetchDashboardSummaryHydrated();
  const mod = await prismaModule();

  if (!mod?.prisma) {
    return {
      executions,
      dashboard: { lastSyncIso: summary.lastSyncIso },
    };
  }

  try {
    const rows = await mod.prisma.testExecution.findMany({
      orderBy: { startedAt: "desc" },
      take: 8,
      select: {
        runId: true,
        environment: true,
        status: true,
        startedAt: true,
        orchestratorId: true,
        summaryJson: true,
      },
    });

    if (rows.length === 0) {
      return {
        executions,
        dashboard: { lastSyncIso: summary.lastSyncIso },
      };
    }

    const mapped: LiveExecutionSummary[] = rows.map((r) => ({
      runId: r.runId,
      name:
        typeof (r.summaryJson as { suiteName?: string } | null)?.suiteName === "string"
          ? (r.summaryJson as { suiteName?: string }).suiteName!
          : `Execution ${r.runId}`,
      environment: r.environment,
      status: normalizeStatus(r.status),
      progressPct: inferProgress(r.status),
      startedAt: r.startedAt.toISOString(),
      updatedAt: summary.lastSyncIso,
      orchestrator: r.orchestratorId ?? undefined,
    }));

    return {
      executions: mapped,
      dashboard: { lastSyncIso: summary.lastSyncIso },
    };
  } catch {
    return {
      executions,
      dashboard: { lastSyncIso: summary.lastSyncIso },
    };
  }
}

function normalizeStatus(s: string): LiveExecutionSummary["status"] {
  const v = s.toLowerCase();
  if (
    v === "queued" ||
    v === "running" ||
    v === "passed" ||
    v === "failed" ||
    v === "skipped" ||
    v === "flaky"
  ) {
    return v;
  }
  if (v === "pass") return "passed";
  if (v === "fail") return "failed";
  return "running";
}

function inferProgress(status: string): number {
  const v = status.toLowerCase();
  if (v === "passed" || v === "failed" || v === "skipped") return 100;
  if (v === "queued") return 8;
  return 55;
}

export async function fetchReportScoresHydrated(): Promise<ReportDomainScores> {
  const scores = await fetchReportScoresMock();
  const mod = await prismaModule();
  if (!mod?.prisma) return scores;

  try {
    const latest = await mod.prisma.reportAggregation.findMany({
      orderBy: { capturedAt: "desc" },
      take: 40,
      select: {
        domain: true,
        seoScore: true,
        a11yIssues: true,
        analyticsMatch: true,
        visualDelta: true,
      },
    });

    if (latest.length === 0) return scores;

    const byDomain = new Map<string, (typeof latest)[0]>();
    for (const row of latest) {
      if (!byDomain.has(row.domain)) byDomain.set(row.domain, row);
    }

    const pick = (...keys: string[]) =>
      keys.map((k) => byDomain.get(k)).find(Boolean);

    const seoRow = pick("seo", "authoring-seo");
    const anaRow = pick("analytics");
    const a11yRow = pick("accessibility", "a11y");
    const visRow = pick("visual");

    return {
      seo:
        seoRow?.seoScore != null
          ? {
              score: Math.round(Number(seoRow.seoScore)),
              regressions: scores.seo.regressions,
              detailsUrl: scores.seo.detailsUrl,
            }
          : scores.seo,
      analytics:
        anaRow?.analyticsMatch != null
          ? {
              matchRatePct: Math.round(Number(anaRow.analyticsMatch)),
              gaps: scores.analytics.gaps,
              detailsUrl: scores.analytics.detailsUrl,
            }
          : scores.analytics,
      accessibility:
        a11yRow?.a11yIssues != null
          ? {
              violations: Number(a11yRow.a11yIssues),
              wcagAaPct: scores.accessibility.wcagAaPct,
              detailsUrl: scores.accessibility.detailsUrl,
            }
          : scores.accessibility,
      visual:
        visRow?.visualDelta != null
          ? {
              figmaDriftPct: Number(visRow.visualDelta),
              flakyPixels: scores.visual.flakyPixels,
              detailsUrl: scores.visual.detailsUrl,
            }
          : scores.visual,
    };
  } catch {
    return scores;
  }
}

export async function fetchAiRootCausesHydrated(): Promise<AiRootCause[]> {
  return fetchAiRootCausesMock();
}

export async function fetchTraceabilityHydrated(): Promise<TraceabilityRow[]> {
  return fetchTraceabilityMock();
}

export async function fetchCoverageRowsHydrated() {
  return fetchCoverageRowsMock();
}

// AI Generated Code by Deloitte + Cursor (END)
