// AI Generated Code by Deloitte + Cursor (BEGIN)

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
import { Separator } from "@/components/ui/separator";
import {
  FRAMEWORK_BADGE,
  FOOTER_ATTRIBUTION,
  PLATFORM_TITLE,
  PLATFORM_VERSION,
} from "@/lib/constants";

export default function AboutPage() {
  return (
    <div className="relative mx-auto max-w-4xl flex-1 space-y-10 px-4 py-14 md:px-8 md:py-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge variant="outline">About · v{PLATFORM_VERSION}</Badge>
          <h1 className="mt-4 text-3xl font-semibold">{PLATFORM_TITLE}</h1>
          <p className="mt-2 text-muted-foreground">
            Transparent overview of the orchestrator-facing dashboard shipped for AEM Playwright
            autonomous QA.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/dashboard">
            <Button>Open dashboard</Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Platform overview</CardTitle>
          <CardDescription>
            The cockpit consolidates authoring and publish validations into a stakeholder-grade view:
            executions, dossiers across SEO/analytics/accessibility/visual, AI-assisted triage, and artifact
            deep-links for traces and screenshots.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>
            Frontend stack: Next.js 15 (App Router) + TypeScript + Tailwind + shadcn-style primitives +
            Recharts. Backend façade: REST routes backed by Postgres via Prisma, with deterministic mocks for
            local UX when the warehouse is absent.
          </p>
          <Separator />
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Release tag
              </dt>
              <dd className="mt-1 font-mono text-xs">{PLATFORM_VERSION}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-foreground">
                Stack badge
              </dt>
              <dd className="mt-1 text-xs">{FRAMEWORK_BADGE}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>AI orchestration</CardTitle>
          <CardDescription>
            Execution agents (authoring lifecycle, publish, mobile responsiveness) emit structured payloads
            to the orchestrator façade. Aggregations hydrate summaries, dossiers, and AI root-cause cards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <ul className="list-disc space-y-2 ps-5">
            <li>REST ingestion path for executions, dossier scores, artifact metadata (`ArtifactMetadata`).</li>
            <li>Report rollups modeled for SEO, accessibility, analytics, and visual deltas (`ReportAggregation`).</li>
            <li>Optional AI RCA layer overlays fingerprints, corroborating signals, and remediation copy.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Developer attribution</CardTitle>
          <CardDescription>
            {FOOTER_ATTRIBUTION}. Built for Deloitte AEM Playwright fleets with pragmatic defaults for mocks,
            Postgres hydration, and future orchestrator hardening.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link href="/">
            <Button variant="outline" size="sm">
              Landing
            </Button>
          </Link>
          <Link href="/dashboard/traceability">
            <Button variant="ghost" size="sm">
              Traceability matrix →
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
