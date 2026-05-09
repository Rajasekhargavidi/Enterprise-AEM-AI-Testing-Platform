"use client";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { ArrowUpRight, Clock } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface DashboardSummaryCardProps {
  title: string;
  subtitle: string;
  value: string;
  helper?: string;
  trendPositive?: boolean;
  href?: string;
  badge?: string;
}

export function DashboardSummaryCard({
  title,
  subtitle,
  value,
  helper,
  trendPositive,
  href,
  badge,
}: DashboardSummaryCardProps) {
  const content = (
    <Card className="border-border/60 bg-gradient-to-b from-card to-card/60">
      <CardHeader className="space-y-1">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          {badge ? <Badge variant="secondary">{badge}</Badge> : null}
        </div>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <div className="px-6 pb-6">
        <p className="text-4xl font-semibold tracking-tight">{value}</p>
        {helper ? (
          <p
            className={
              trendPositive !== undefined
                ? trendPositive
                  ? "mt-2 text-xs text-emerald-500 dark:text-emerald-400"
                  : "mt-2 text-xs text-amber-500 dark:text-amber-400"
                : "mt-2 text-xs text-muted-foreground"
            }
          >
            {helper}
          </p>
        ) : null}
      </div>
      {href ? (
        <CardFooter className="flex items-center justify-between border-t border-border/50 text-xs font-medium text-primary">
          <span className="flex items-center gap-1">
            <Clock className="size-3.5" />
            Drill down
          </span>
          <ArrowUpRight className="size-4" aria-hidden />
        </CardFooter>
      ) : null}
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block transition hover:opacity-[0.98]">
        {content}
      </Link>
    );
  }

  return content;
}

// AI Generated Code by Deloitte + Cursor (END)
