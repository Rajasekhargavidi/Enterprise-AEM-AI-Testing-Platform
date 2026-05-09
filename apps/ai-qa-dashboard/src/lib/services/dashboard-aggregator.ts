// AI Generated Code by Deloitte + Cursor (BEGIN)

import type {
  AiRootCause,
  DashboardSummary,
  LiveExecutionSummary,
  ReportDomainScores,
  TraceabilityRow,
} from "@/lib/api/types";

const now = () => new Date();

function iso(d: Date) {
  return d.toISOString();
}

export async function fetchLiveSummaryMock(): Promise<LiveExecutionSummary[]> {
  const t = now();
  return [
    {
      runId: "RUN-98214",
      name: "AEM lifecycle • Ai Space authoring",
      environment: "qa",
      status: "running",
      progressPct: 62,
      startedAt: iso(new Date(t.getTime() - 8 * 60_000)),
      updatedAt: iso(t),
      orchestrator: "runAemFullValidationFlow",
    },
    {
      runId: "RUN-98210",
      name: "@aem-priority-templates chromium",
      environment: "staging",
      status: "passed",
      progressPct: 100,
      startedAt: iso(new Date(t.getTime() - 210 * 60_000)),
      updatedAt: iso(new Date(t.getTime() - 5 * 60_000)),
      orchestrator: "AuthorAgent + PublishValidationAgent",
    },
    {
      runId: "RUN-98208",
      name: "MobileValidationAgent.validateAcrossDevices",
      environment: "qa",
      status: "failed",
      progressPct: 71,
      startedAt: iso(new Date(t.getTime() - 35 * 60_000)),
      updatedAt: iso(new Date(t.getTime() - 2 * 60_000)),
      orchestrator: "MobileValidationAgent",
    },
  ];
}

export async function fetchDashboardSummaryMock(): Promise<DashboardSummary> {
  const t = now();
  return {
    executionsTotal: 1284,
    passRatePct: 94.2,
    avgDurationMin: 18.7,
    openCriticalDefects: 3,
    lastSyncIso: iso(t),
  };
}

export async function fetchReportScoresMock(): Promise<ReportDomainScores> {
  return {
    seo: {
      score: 88,
      regressions: 2,
      detailsUrl: "/dashboard/reports/seo",
    },
    analytics: {
      matchRatePct: 92,
      gaps: 4,
      detailsUrl: "/dashboard/reports/analytics",
    },
    accessibility: {
      violations: 11,
      wcagAaPct: 96,
      detailsUrl: "/dashboard/reports/accessibility",
    },
    visual: {
      figmaDriftPct: 1.2,
      flakyPixels: 420,
      detailsUrl: "/dashboard/reports/visual",
    },
  };
}

export async function fetchAiRootCausesMock(): Promise<AiRootCause[]> {
  return [
    {
      id: "rc-1",
      severity: "critical",
      fingerprint: "publish_validation_network_idle_timeout",
      hypothesis:
        "Third-party CMP script blocked network idle; publish validation flaky on cold cache.",
      corroboratingSignals: [
        "ConsoleMonitor: repeated long tasks",
        "Trace: stalled /collect requests",
      ],
      suggestedRemediation:
        "Cap waitUntil=strategy per surface; whitelist analytics beacon in hydration gate.",
    },
    {
      id: "rc-2",
      severity: "high",
      fingerprint: "responsive_overflow_global_nav",
      hypothesis:
        "Navigation overflow on 390px emulation — CSS grid breakpoint gap between AEM components.",
      corroboratingSignals: ["ResponsiveValidator: horizontalOverflowPx>120", "Screenshots/nav.png"],
      suggestedRemediation:
        "Patch theme token container width; rerun mobile-validation suite slice.",
    },
  ];
}

export interface CoverageRow {
  domain: string;
  suites: number;
  cases: number;
  coveredPct: number;
}

export async function fetchCoverageRowsMock(): Promise<CoverageRow[]> {
  return [
    {
      domain: "Author / edit surface",
      suites: 6,
      cases: 48,
      coveredPct: 96,
    },
    {
      domain: "Publish + dispatcher",
      suites: 4,
      cases: 36,
      coveredPct: 91,
    },
    {
      domain: "SSR + analytics beacons",
      suites: 3,
      cases: 22,
      coveredPct: 88,
    },
    {
      domain: "Mobile responsive grids",
      suites: 5,
      cases: 31,
      coveredPct: 84,
    },
    {
      domain: "Visual / Figma baselines",
      suites: 2,
      cases: 14,
      coveredPct: 79,
    },
  ];
}

export async function fetchTraceabilityMock(): Promise<TraceabilityRow[]> {
  return [
    {
      requirementId: "AEM-QA-441",
      epic: "Authoring fidelity",
      testCases: 18,
      lastPassIso: iso(new Date(now().getTime() - 7200_000)),
      coveragePct: 100,
    },
    {
      requirementId: "AEM-QA-502",
      epic: "Publish SEO conformance",
      testCases: 12,
      lastPassIso: iso(new Date(now().getTime() - 86400_000)),
      coveragePct: 92,
    },
    {
      requirementId: "AEM-QA-601",
      epic: "Mobile analytics parity",
      testCases: 9,
      lastPassIso: iso(new Date(now().getTime() - 3400_000)),
      coveragePct: 88,
    },
  ];
}

// AI Generated Code by Deloitte + Cursor (END)
