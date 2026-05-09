// AI Generated Code by Deloitte + Cursor (BEGIN)

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { ExecutionStatus } from "@/lib/api/types";
import { fetchLiveExecutionsHydrated } from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

const statusTone: Record<ExecutionStatus, string> = {
  queued: "border-muted-foreground/40",
  running: "border-blue-400/45",
  passed: "border-emerald-500/55",
  failed: "border-destructive/60",
  skipped: "border-amber-500/55",
  flaky: "border-violet-500/55",
};

export default async function ExecutionsPage() {
  const { executions, dashboard } = await fetchLiveExecutionsHydrated();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">
          Telemetry · last sync {dashboard.lastSyncIso}
        </p>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Live executions</h1>
            <p className="text-sm text-muted-foreground">
              Surfaces orchestrator-fed runs; hydrate from PostgreSQL `TestExecution` when available.
            </p>
          </div>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Lane monitor</CardTitle>
          <CardDescription>
            Mirrors the polling payload used by `/api/v1/executions/live`.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-border/60 px-0">
          {executions.map((exec) => (
            <div key={exec.runId} className="space-y-2 px-6 py-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-medium">{exec.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Orchestrator lane · {exec.orchestrator ?? "n/a"}
                  </p>
                </div>
                <Badge variant="outline">{exec.environment}</Badge>
              </div>
              <div
                className={`rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground ${statusTone[exec.status]}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm text-foreground">{exec.runId}</span>
                  <Badge variant="secondary">{exec.status}</Badge>
                </div>
                <Separator className="my-2 opacity-70" />
                <div className="flex flex-wrap gap-4">
                  <span>{exec.progressPct}% progress</span>
                  <span>Started {exec.startedAt}</span>
                  <span>Updated {exec.updatedAt}</span>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
