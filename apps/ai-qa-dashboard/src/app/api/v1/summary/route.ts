import { NextResponse } from "next/server";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { fetchDashboardSummaryHydrated } from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const summary = await fetchDashboardSummaryHydrated();
    return NextResponse.json(summary, { headers: { "cache-control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("GET /api/v1/summary", error);
    return NextResponse.json({ error: "summary_unavailable" }, { status: 500 });
  }
}

// AI Generated Code by Deloitte + Cursor (END)
