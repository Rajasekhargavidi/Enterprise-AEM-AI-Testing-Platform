// AI Generated Code by Deloitte + Cursor (BEGIN)

/**
 * Bas URL for linking to uploaded Playwright HTML reports / trace viewer artifacts.
 * Example: https://reports.example.internal/ci
 */
export function getPublicTraceBase(): string {
  const raw =
    typeof process.env.NEXT_PUBLIC_PLAYWRIGHT_REPORT_BASE === "string"
      ? process.env.NEXT_PUBLIC_PLAYWRIGHT_REPORT_BASE.trim()
      : "";
  return raw.replace(/\/$/, "");
}

// AI Generated Code by Deloitte + Cursor (END)
