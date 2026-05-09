// AI Generated Code by Deloitte + Cursor (BEGIN)

"use client";

import { ExternalLink, Image as ImageIcon, Waypoints } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getPublicTraceBase } from "@/lib/env";

const SAMPLE_RUNS = [
  {
    id: "RUN-98214",
    label: "AEM authoring lifecycle slice",
    screenshotPath: "/artifacts/RUN-98214/screenshots/nav-overflow.png",
    tracePath: "/artifacts/RUN-98214/playwright-report/index.html#/trace/trace.zip",
  },
  {
    id: "RUN-98208",
    label: "@aem priority templates · chromium",
    screenshotPath: "/artifacts/RUN-98208/screenshots/full-page-home.png",
    tracePath: "/artifacts/RUN-98208/playwright-report/trace/index.html",
  },
];

export function ArtifactViewerHub() {
  const base = getPublicTraceBase();
  const wired = Boolean(base);

  const hrefFor = (path: string) => (wired ? `${base}${path}` : "#");

  return (
    <div className="space-y-6">
      {!wired ? (
        <Card className="border-amber-500/40 bg-amber-500/5">
          <CardHeader className="space-y-2">
            <CardTitle className="text-base">Wire your artifact CDN</CardTitle>
            <CardDescription>
              Set <code className="font-mono text-xs">NEXT_PUBLIC_PLAYWRIGHT_REPORT_BASE</code> to the HTTPS
              origin hosting Playwright traces and screenshots. Links below stay disabled until it is configured.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : null}

      <Tabs defaultValue="screenshots">
        <TabsList>
          <TabsTrigger value="screenshots" className="gap-2">
            <ImageIcon className="size-4" />
            Screenshots
          </TabsTrigger>
          <TabsTrigger value="traces" className="gap-2">
            <Waypoints className="size-4" />
            Trace viewer
          </TabsTrigger>
        </TabsList>
        <TabsContent value="screenshots" className="space-y-3">
          {SAMPLE_RUNS.map((run) => (
            <Card key={`${run.id}-shot`}>
              <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                <div>
                  <CardTitle className="text-base">{run.label}</CardTitle>
                  <CardDescription>{run.id}</CardDescription>
                </div>
                <Badge variant="outline">PNG / WebP</Badge>
              </CardHeader>
              <CardContent>
                <ArtifactLink wired={wired} href={hrefFor(run.screenshotPath)} label={`Open screenshot`} />
              </CardContent>
            </Card>
          ))}
        </TabsContent>
        <TabsContent value="traces" className="space-y-3">
          {SAMPLE_RUNS.map((run) => (
            <Card key={`${run.id}-trace`}>
              <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                <div>
                  <CardTitle className="text-base">{run.label}</CardTitle>
                  <CardDescription>Playwright timeline + network overlays</CardDescription>
                </div>
                <Badge variant="secondary">trace.zip</Badge>
              </CardHeader>
              <CardContent>
                <ArtifactLink wired={wired} href={hrefFor(run.tracePath)} label="Launch viewer" />
              </CardContent>
            </Card>
          ))}
          <Card className="border-dashed">
            <CardHeader>
              <CardTitle className="text-base">Embed mode</CardTitle>
              <CardDescription>
                For kiosk walls, iframe the viewer URL and set the iframe <code>allow</code> attribute to include{" "}
                <code>fullscreen</code> alongside this dashboard chrome.
              </CardDescription>
            </CardHeader>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ArtifactLink({ wired, href, label }: { wired: boolean; href: string; label: string }) {
  if (!wired) {
    return (
      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
        <ExternalLink className="size-4 opacity-70" aria-hidden />
        {`${label} (configure base URL)`}
      </span>
    );
  }
  return (
    <a
      className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      href={href}
      target="_blank"
      rel="noreferrer noopener"
    >
      <ExternalLink className="size-4" aria-hidden />
      {label}
    </a>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
