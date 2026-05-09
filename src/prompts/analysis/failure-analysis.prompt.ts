// AI Generated Code by Deloitte + Cursor (BEGIN)
export interface FailureAnalysisPromptInput {
  testTitle: string;
  errorMessage: string;
  stackTrace?: string;
  consoleLogs?: string;
  networkErrors?: string[];
}

export function failureAnalysisPrompt(input: FailureAnalysisPromptInput): string {
  return `Analyze the following Playwright test failure and propose root causes plus next steps.

TEST: ${input.testTitle}

ERROR
${input.errorMessage}

STACK TRACE
${input.stackTrace ?? 'N/A'}

BROWSER CONSOLE LOGS (last entries)
${input.consoleLogs ?? 'N/A'}

FAILED NETWORK REQUESTS
${(input.networkErrors ?? []).join('\n') || 'N/A'}

RESPONSE FORMAT (strict JSON)
{
  "category": "selector|timing|network|assertion|environment|data|other",
  "rootCauses": ["..."],
  "nextSteps": ["..."],
  "confidence": "low|medium|high"
}`;
}
// AI Generated Code by Deloitte + Cursor (END)
