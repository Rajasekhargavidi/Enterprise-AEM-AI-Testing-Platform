// AI Generated Code by Deloitte + Cursor (BEGIN)

import {
  Accessibility,
  BarChart3,
  LayoutDashboard,
  Radio,
  Search,
  Sparkles,
  Waypoints,
} from "lucide-react";
import Link from "next/link";

import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FRAMEWORK_BADGE, PLATFORM_TITLE, PLATFORM_VERSION } from "@/lib/constants";

const highlights = [
  {
    icon: LayoutDashboard,
    title: "Unified cockpit",
    body: "Summary widgets, telemetry, and stakeholder-ready cards for AEM validation.",
  },
  {
    icon: Radio,
    title: "Real-time executions",
    body: "Live lanes from orchestrator hooks with polling-ready REST surfaces.",
  },
  {
    icon: Search,
    title: "SEO & analytics dossiers",
    body: "Domain reports with regressions and coverage signals for authoring + publish.",
  },
  {
    icon: Accessibility,
    title: "Accessibility guardrails",
    body: "WCAG conformance trends with blocker triage and drill-down dossiers.",
  },
  {
    icon: Waypoints,
    title: "Traceability matrix",
    body: "Maps requirements → automated cases with freshness and coverage heat.",
  },
  {
    icon: BarChart3,
    title: "Visual / Figma parity",
    body: "Diff pixels, flaky regions, and design baseline governance in one glance.",
  },
];

export default function LandingPage() {
  return (
    <>
      <div className="absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/15 via-background to-transparent" />
      <div className="relative border-b bg-card/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Sparkles className="size-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                AEM Playwright Fleet
              </p>
              <p className="text-lg font-semibold leading-snug">{PLATFORM_TITLE}</p>
            </div>
            <Badge variant="outline" className="hidden md:inline-flex">
              v{PLATFORM_VERSION}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/about">
              <Button variant="ghost" size="sm" className="hidden sm:inline-flex">
                About
              </Button>
            </Link>
            <ThemeToggle />
            <Link href="/dashboard">
              <Button size="sm">Open dashboard</Button>
            </Link>
          </div>
        </div>
      </div>

      <main className="relative mx-auto max-w-6xl flex-1 space-y-16 px-4 py-14 md:px-8 md:py-20">
        <section className="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)] lg:items-center">
          <div className="space-y-8">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-border/60 bg-muted/30 px-3 py-1 text-[11px] font-medium text-muted-foreground">
              Autonomous AEM validation · orchestrator-ready
              <span className="hidden sm:inline-block">•</span>
              <span className="hidden sm:inline">{FRAMEWORK_BADGE}</span>
            </div>
            <div className="space-y-4">
              <h1 className="text-balance text-4xl font-semibold tracking-tight md:text-5xl lg:text-[3.05rem]">
                Enterprise dashboard for AEM Playwright quality engineering
              </h1>
              <p className="max-w-xl text-lg text-muted-foreground">
                Command live executions, multi-domain dossiers (SEO, analytics, accessibility,
                visuals), AI-assisted root-cause, and artifact trace viewers — wired for Postgres
                aggregations behind a clean REST façade.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard">
                <Button size="lg" className="px-8">
                  Launch cockpit
                </Button>
              </Link>
              <Link href="/about">
                <Button size="lg" variant="outline" className="px-8">
                  Platform dossier
                </Button>
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Uptime-ready panels" value="SOC2-friendly" helper="Composable widgets" />
              <Stat label="Themes" value="Dark / Light" helper="Executive + engineering views" />
              <Stat label="Data plane" value="PostgreSQL" helper="Aggregation + mocks" />
            </div>
          </div>

          <Card className="border-primary/25 bg-gradient-to-b from-card to-card/70 shadow-xl shadow-primary/5">
            <CardHeader className="space-y-2">
              <CardTitle className="text-xl">Operational snapshot</CardTitle>
              <CardDescription>
                Curated KPIs mirrored from orchestrator payloads and CI artifacts — swap mocks for live
                Prisma aggregates as data lands.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {[
                { label: "Pass rate", val: "94.2%", chip: "+1.8%" },
                { label: "Active lanes", val: "3", chip: "orchestrator" },
                { label: "Artifacts indexed", val: "12.4k", chip: "traces/screens" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 px-3 py-2"
                >
                  <div>
                    <p className="text-xs text-muted-foreground">{row.label}</p>
                    <p className="text-lg font-semibold">{row.val}</p>
                  </div>
                  <Badge variant="secondary">{row.chip}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </section>

        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">
                Why teams adopt this stack
              </p>
              <h2 className="text-2xl font-semibold md:text-3xl">
                Opinionated dashboards, modular architecture
              </h2>
            </div>
            <Link href="/dashboard/coverage">
              <Button variant="ghost" size="sm" className="text-primary hover:text-primary">
                Browse coverage →
              </Button>
            </Link>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {highlights.map(({ icon: Icon, title, body }) => (
              <Card key={title} className="border-border/70 bg-muted/10">
                <CardHeader className="space-y-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <CardTitle className="text-base">{title}</CardTitle>
                  <CardDescription>{body}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}

function Stat({ label, value, helper }: { label: string; value: string; helper: string }) {
  return (
    <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{helper}</p>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
