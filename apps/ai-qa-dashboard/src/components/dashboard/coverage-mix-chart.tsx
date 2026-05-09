"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const data = [
  { name: "Authoring", value: 34, color: "hsl(221, 83%, 53%)" },
  { name: "Publish", value: 28, color: "hsl(188, 85%, 40%)" },
  { name: "Mobile", value: 18, color: "hsl(152, 63%, 45%)" },
  { name: "Analytics", value: 12, color: "hsl(38, 92%, 50%)" },
  { name: "Other", value: 8, color: "hsl(215, 20%, 45%)" },
];

export function CoverageMixChart() {
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="text-base">Validation coverage mix</CardTitle>
        <p className="text-sm text-muted-foreground">
          Weighted minutes by validation domain (illustrative).
        </p>
      </CardHeader>
      <CardContent className="h-64 min-h-[256px] min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={60}
              outerRadius={84}
              paddingAngle={3}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
