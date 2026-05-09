// AI Generated Code by Deloitte + Cursor (BEGIN)
export interface SelectorHealingPromptInput {
  brokenSelector: string;
  intent: string;
  url: string;
  domSnippet: string;
  accessibilityTree: string;
}

export function selectorHealingPrompt(input: SelectorHealingPromptInput): string {
  return `You are repairing a broken Playwright selector.

CONTEXT
- Page URL: ${input.url}
- Test intent: ${input.intent}
- Broken selector: ${input.brokenSelector}

ACCESSIBILITY TREE (truncated)
${input.accessibilityTree || 'N/A'}

DOM SNIPPET (truncated)
${input.domSnippet}

TASK
Propose ONE robust Playwright selector that satisfies the intent above.
Prefer in this order: getByTestId, getByRole + accessible name, getByLabel, getByPlaceholder, CSS, XPath.
Avoid brittle selectors (auto-generated class names, indexed nth-child unless necessary).

RESPONSE FORMAT (strict JSON, no commentary)
{
  "selector": "<playwright selector string>",
  "rationale": "<one-sentence reason>"
}`;
}
// AI Generated Code by Deloitte + Cursor (END)
