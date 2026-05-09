"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { AlertTriangle, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { AiRootCause } from "@/lib/api/types";

const severityVariant: Record<AiRootCause["severity"], "destructive" | "warning" | "secondary"> =
  {
    critical: "destructive",
    high: "warning",
    medium: "secondary",
  };

export function AiRootCausePanel({ items }: { items: AiRootCause[] }) {
  return (
    <Card className="border-border/60">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="size-4 text-primary" />
            AI root-cause analysis
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Correlates traces, console, and diff artifacts for triage acceleration.
          </p>
        </div>
        <Badge variant="outline">Preview</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-lg border border-border/60 bg-muted/20 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={severityVariant[item.severity]}>{item.severity}</Badge>
              <code className="rounded bg-muted px-2 py-0.5 text-xs">{item.fingerprint}</code>
            </div>
            <p className="mt-3 text-sm font-medium">{item.hypothesis}</p>
            <Separator className="my-3" />
            <ul className="space-y-1 text-xs text-muted-foreground">
              {item.corroboratingSignals.map((sig) => (
                <li key={sig} className="flex gap-2">
                  <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                  {sig}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-primary">{item.suggestedRemediation}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
