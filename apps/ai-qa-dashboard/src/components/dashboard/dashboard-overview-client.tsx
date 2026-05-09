"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { useEffect, useState } from "react";

import { DashboardSummaryCard } from "@/components/dashboard/summary-card";
import { ExecutionTrendChart } from "@/components/dashboard/execution-trend-chart";
import { CoverageMixChart } from "@/components/dashboard/coverage-mix-chart";
import { AiRootCausePanel } from "@/components/dashboard/ai-root-cause-panel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type {
  AiRootCause,
  DashboardSummary,
  LiveExecutionSummary,
  ReportDomainScores,
} from "@/lib/api/types";

interface DashboardOverviewClientProps {
  initialSummary: DashboardSummary;
  initialLive: LiveExecutionSummary[];
  scores: ReportDomainScores;
  initialAi: AiRootCause[];
}

export function DashboardOverviewClient({
  initialSummary,
  initialLive,
  scores,
  initialAi,
}: DashboardOverviewClientProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [live, setLive] = useState(initialLive);
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    const id = setInterval(async () => {
      setPulse((p) => p + 1);
      try {
        const res = await fetch("/api/v1/executions/live", { cache: "no-store" });
        if (res.ok) {
          const payload = await res.json();
          setLive(payload.executions ?? []);
          setSummary((prev) =>
            typeof payload.dashboard?.lastSyncIso === "string"
              ? { ...prev, lastSyncIso: payload.dashboard.lastSyncIso }
              : prev,
          );
        }
      } catch {
        /* offline — keep mocks */
      }
    }, 8_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            Real-time cockpit
          </p>
          <h1 className="text-2xl font-semibold md:text-3xl">
            AEM autonomous validation runway
          </h1>
          <p className="text-sm text-muted-foreground">
            Pulse #{pulse}
            {" · "}last sync{" "}
            <span className="font-medium text-foreground">{summary.lastSyncIso}</span>
          </p>
        </div>
        <Badge variant="success" className="h-7 px-3 text-xs uppercase">
          Streams healthy
        </Badge>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DashboardSummaryCard
          title="Total executions"
          subtitle="Rolling 90 days"
          value={summary.executionsTotal.toLocaleString()}
          helper="+128 vs prev window"
          trendPositive
          href="/dashboard/traceability"
        />
        <DashboardSummaryCard
          title="Weighted pass rate"
          subtitle="All mandatory gates"
          value={`${summary.passRatePct.toFixed(1)}%`}
          helper="Within SLO corridor"
          trendPositive
        />
        <DashboardSummaryCard
          title="Mean duration"
          subtitle="Median aware"
          value={`${summary.avgDurationMin.toFixed(1)}m`}
          helper="Across orchestrated suites"
          href="/dashboard/executions"
        />
        <DashboardSummaryCard
          title="Open critical defects"
          subtitle="P0+P1 blocker posture"
          value={summary.openCriticalDefects.toString()}
          helper="Assign triage queues"
          trendPositive={summary.openCriticalDefects <= 5}
          badge="Executive"
          href="/dashboard/reports/visual"
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <ExecutionTrendChart />
          <div className="grid gap-4 md:grid-cols-2">
            <ReportSnippet
              title="SEO health"
              value={`${scores.seo.score}/100`}
              details={`${scores.seo.regressions} regressions`}
              href={scores.seo.detailsUrl}
            />
            <ReportSnippet
              title="Analytics conformance"
              value={`${scores.analytics.matchRatePct}%`}
              details={`${scores.analytics.gaps} unsatisfied probes`}
              href={scores.analytics.detailsUrl}
            />
            <ReportSnippet
              title="Accessibility (axe)"
              value={`${scores.accessibility.wcagAaPct}% AA coverage`}
              details={`${scores.accessibility.violations} active violations`}
              href={scores.accessibility.detailsUrl}
            />
            <ReportSnippet
              title="Visual / Figma"
              value={`${scores.visual.figmaDriftPct}% drift`}
              details={`${scores.visual.flakyPixels}px noisy pixels`}
              href={scores.visual.detailsUrl}
            />
          </div>
        </div>
        <div className="space-y-4">
          <CoverageMixChart />
          <Card className="border-border/60">
            <CardHeader>
              <CardTitle className="text-base">Hot executions</CardTitle>
              <p className="text-xs text-muted-foreground">
                Polling orchestrator façade every 8s.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {live.map((row) => (
                <ExecutionRow key={row.runId} row={row} />
              ))}
            </CardContent>
          </Card>
        </div>
      </section>

      <AiRootCausePanel items={initialAi} />
    </div>
  );
}

function ReportSnippet({
  title,
  value,
  details,
  href,
}: {
  title: string;
  value: string;
  details: string;
  href: string;
}) {
  return (
    <Card className="border-border/60">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-xs text-muted-foreground">
        <p className="text-2xl font-semibold text-foreground">{value}</p>
        <p>{details}</p>
        <a className="text-primary hover:underline" href={href}>
          Open dossier →
        </a>
      </CardContent>
    </Card>
  );
}

function ExecutionRow({ row }: { row: LiveExecutionSummary }) {
  const tint =
    row.status === "passed"
      ? "border-emerald-500/40"
      : row.status === "failed"
        ? "border-red-500/40"
        : "border-blue-400/40";
  return (
    <div className={`rounded-lg border bg-muted/40 p-3 ${tint}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{row.name}</p>
        <Badge variant="outline">{row.status}</Badge>
      </div>
      <Separator className="my-2" />
      <div className="flex flex-wrap items-center justify-between text-xs text-muted-foreground">
        <span>{row.runId}</span>
        <span>{row.environment.toUpperCase()}</span>
        <span>{row.progressPct}% lane</span>
      </div>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
