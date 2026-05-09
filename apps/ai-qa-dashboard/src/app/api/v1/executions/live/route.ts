import { NextResponse } from "next/server";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { fetchLiveExecutionsHydrated } from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await fetchLiveExecutionsHydrated();
    return NextResponse.json(payload, { headers: { "cache-control": "no-store, max-age=0" } });
  } catch (error) {
    console.error("GET /api/v1/executions/live", error);
    return NextResponse.json({ error: "live_executions_unavailable" }, { status: 500 });
  }
}

// AI Generated Code by Deloitte + Cursor (END)
