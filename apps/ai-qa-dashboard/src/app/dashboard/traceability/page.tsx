// AI Generated Code by Deloitte + Cursor (BEGIN)

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { fetchTraceabilityHydrated } from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

export default async function TraceabilityPage() {
  const rows = await fetchTraceabilityHydrated();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">
          Requirements federation
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Traceability matrix</h1>
        <p className="max-w-3xl text-muted-foreground">
          Maps AEM program requirements into automated AEM Playwright envelopes. Hydrate freshness from orchestrator runs
          and ALM ticketing systems through the ingestion API.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Controlled matrix</CardTitle>
          <CardDescription>
            Last pass timestamps are illustrative until wired to Postgres `ReportAggregation.rawPayload.requirementPins`.
          </CardDescription>
        </CardHeader>
        <Separator />
        <CardContent className="overflow-x-auto px-0">
          <table className="min-w-[720px] w-full caption-bottom border-collapse text-sm">
            <thead className="bg-muted/60 text-muted-foreground">
              <tr>
                <th className="px-6 py-3 text-left font-medium">Requirement</th>
                <th className="px-6 py-3 text-left font-medium">Epic</th>
                <th className="px-6 py-3 text-left font-medium">Mapped cases</th>
                <th className="px-6 py-3 text-left font-medium">Coverage</th>
                <th className="px-6 py-3 text-left font-medium">Freshness</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.requirementId} className="border-t border-border/60">
                  <td className="px-6 py-3 font-mono text-xs font-semibold text-foreground">
                    {row.requirementId}
                  </td>
                  <td className="px-6 py-3">{row.epic}</td>
                  <td className="px-6 py-3">
                    <Badge variant="outline">{row.testCases} tests</Badge>
                  </td>
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${row.coveragePct}%` }}
                          aria-valuenow={row.coveragePct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          role="progressbar"
                        />
                      </div>
                      <span className="text-xs">{row.coveragePct}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-3 text-muted-foreground">{row.lastPassIso}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
        <CardFooter className="text-xs text-muted-foreground">
          Export adapters (CSV/XLSX/Jira CSV) attach through the aggregator service — scaffold with `POST /api/v1/matrix/export`.
        </CardFooter>
      </Card>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
