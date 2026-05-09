import { NextResponse } from "next/server";

// AI Generated Code by Deloitte + Cursor (BEGIN)

import { fetchAiRootCausesHydrated } from "@/lib/services/data-layer";

export async function GET() {
  try {
    const items = await fetchAiRootCausesHydrated();
    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/v1/ai/root-causes", error);
    return NextResponse.json({ error: "ai_root_cause_unavailable" }, { status: 500 });
  }
}

// AI Generated Code by Deloitte + Cursor (END)
