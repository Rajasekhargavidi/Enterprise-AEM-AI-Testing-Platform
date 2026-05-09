// AI Generated Code by Deloitte + Cursor (BEGIN)
export interface TestGenerationPromptInput {
  feature: string;
  acceptanceCriteria: string[];
  pageObjectName?: string;
}

export function testGenerationPrompt(input: TestGenerationPromptInput): string {
  const ac = input.acceptanceCriteria.map((c, i) => `${i + 1}. ${c}`).join('\n');
  return `Generate a Playwright + TypeScript test spec for the following feature.

FEATURE: ${input.feature}

ACCEPTANCE CRITERIA
${ac}

CONSTRAINTS
- Use the project fixture: import { test, expect } from '@fixtures/test-fixtures';
- Use Page Objects from '@pages/*' (e.g., LoginPage, DashboardPage).
${input.pageObjectName ? `- Primary page object to use: ${input.pageObjectName}` : ''}
- Each test must have at least one expect assertion.
- Tag tests with @generated and @smoke or @regression as appropriate.
- Use describe block with the feature name.
- Avoid hard-coded credentials; read from the 'config' fixture or '@config/index'.
- Use logger fixture for important steps.
- No console.log statements.

OUTPUT
Return ONLY valid TypeScript code for a single .spec.ts file. Do not include explanations or markdown fences.`;
}
// AI Generated Code by Deloitte + Cursor (END)
