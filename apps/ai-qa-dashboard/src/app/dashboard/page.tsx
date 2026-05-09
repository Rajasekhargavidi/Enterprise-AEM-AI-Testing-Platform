// AI Generated Code by Deloitte + Cursor (BEGIN)

import { DashboardOverviewClient } from "@/components/dashboard/dashboard-overview-client";
import {
  fetchAiRootCausesHydrated,
  fetchDashboardSummaryHydrated,
  fetchLiveExecutionsHydrated,
  fetchReportScoresHydrated,
} from "@/lib/services/data-layer";

export const dynamic = "force-dynamic";

export default async function DashboardHomePage() {
  const [summary, livePayload, scores, ai] = await Promise.all([
    fetchDashboardSummaryHydrated(),
    fetchLiveExecutionsHydrated(),
    fetchReportScoresHydrated(),
    fetchAiRootCausesHydrated(),
  ]);

  return (
    <DashboardOverviewClient
      initialSummary={summary}
      initialLive={livePayload.executions}
      scores={scores}
      initialAi={ai}
    />
  );
}

// AI Generated Code by Deloitte + Cursor (END)
