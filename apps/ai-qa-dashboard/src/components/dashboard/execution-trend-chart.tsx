"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const data = [
  { name: "Mon", pass: 72, fail: 5 },
  { name: "Tue", pass: 78, fail: 3 },
  { name: "Wed", pass: 81, fail: 4 },
  { name: "Thu", pass: 86, fail: 2 },
  { name: "Fri", pass: 90, fail: 3 },
  { name: "Sat", pass: 44, fail: 1 },
  { name: "Sun", pass: 38, fail: 2 },
];

export function ExecutionTrendChart() {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="text-base">Execution throughput</CardTitle>
        <p className="text-sm text-muted-foreground">
          Pass vs fail trend (mock series — wire to orchestrator feed).
        </p>
      </CardHeader>
      <CardContent className="h-72 min-h-[280px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="pass" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(152, 63%, 45%)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="hsl(152, 63%, 45%)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="fail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(350, 89%, 60%)" stopOpacity={0.8} />
                <stop offset="95%" stopColor="hsl(350, 89%, 60%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
            <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
            <YAxis tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
            />
            <Area
              type="monotone"
              dataKey="pass"
              stackId="1"
              stroke="hsl(152, 63%, 45%)"
              fill="url(#pass)"
            />
            <Area
              type="monotone"
              dataKey="fail"
              stackId="2"
              stroke="hsl(350, 89%, 60%)"
              fill="url(#fail)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
