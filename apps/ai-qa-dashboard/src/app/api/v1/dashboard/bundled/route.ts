import { NextResponse } from "next/server";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import {
  fetchAiRootCausesHydrated,
  fetchDashboardSummaryHydrated,
  fetchLiveExecutionsHydrated,
  fetchReportScoresHydrated,
  fetchTraceabilityHydrated,
} from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [summary, executionsBundle, scores, ai, traceability] = await Promise.all([
      fetchDashboardSummaryHydrated(),
      fetchLiveExecutionsHydrated(),
      fetchReportScoresHydrated(),
      fetchAiRootCausesHydrated(),
      fetchTraceabilityHydrated(),
    ]);

    return NextResponse.json({
      summary,
      live: executionsBundle,
      scores,
      ai,
      traceability,
    });
  } catch (error) {
    console.error("GET /api/v1/dashboard/bundled", error);
    return NextResponse.json({ error: "bundle_unavailable" }, { status: 500 });
  }
}

// AI Generated Code by Deloitte + Cursor (END)
