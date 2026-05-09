"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { CoverageRow } from "@/lib/services/dashboard-aggregator";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function CoverageBars({ rows }: { rows: CoverageRow[] }) {
  const data = rows.map((r) => ({
    domain:
      r.domain.length > 24 ? `${r.domain.slice(0, 22)}\u2026` : r.domain,
    covered: r.coveredPct,
  }));

  return (
    <Card className="border-border/70">
      <CardHeader>
        <CardTitle className="text-base">Weighted coverage bars</CardTitle>
        <p className="text-xs text-muted-foreground">
          Composite coverage by validation domain — extend with Postgres rollups (`ReportAggregation.coveragePct`).
        </p>
      </CardHeader>
      <CardContent className="h-80 min-h-[320px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart layout="vertical" data={data} margin={{ left: 8 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
            <XAxis type="number" domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
            <YAxis
              type="category"
              dataKey="domain"
              width={148}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              interval={0}
            />
            <Tooltip
              cursor={{ fill: "hsl(var(--muted))/0.35" }}
              formatter={(value) =>
                value != null ? [`${String(value)}% covered`, "Domain"] : ["", ""]
              }
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "10px",
              }}
            />
            <Bar dataKey="covered" fill="hsl(var(--accent))" radius={[8, 8, 8, 8]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
