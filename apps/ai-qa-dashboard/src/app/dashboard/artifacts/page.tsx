// AI Generated Code by Deloitte + Cursor (BEGIN)

import { ArtifactViewerHub } from "@/components/dashboard/artifact-viewer-hub";

export const dynamic = "force-dynamic";

export default function ArtifactsPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">Evidence locker</p>
        <h1 className="text-3xl font-semibold tracking-tight">Screenshots & trace viewer</h1>
        <p className="max-w-2xl text-muted-foreground">
          Deep-links to Playwright reporters, trace archives, and diff tiles. Persist paths in Postgres using{" "}
          <code className="font-mono text-xs">artifact_metadata</code> and surface signed URLs via this façade.
        </p>
      </header>
      <ArtifactViewerHub />
    </div>
  );
}

// AI Generated Code by Deloitte + Cursor (END)
