// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';

import { aiClient } from '../clients/openai-client';

import type { Page } from '@playwright/test';

export interface DomHintEntry {
  tag: string;
  id?: string;
  testId?: string;
  ariaLabel?: string;
  name?: string;
  role?: string;
  placeholder?: string;
  textSnippet: string;
  tabIndex?: string;
}

export interface AiLocatorEngineInput {
  /** Original selector Playwright attempted. */
  brokenSelector: string;
  intent: string;
  url: string;
  /** Last thrown error excerpt (helps disambiguate strict mode vs timeout). */
  errorSnippet?: string;
}

export interface HealCandidate {
  selector: string;
  rationale: string;
  /** 0–1 relative confidence assigned by model. */
  confidence?: number;
}

const ENGINE_SYSTEM_PROMPT =
  'You propose Playwright locators expressed as SINGLE CSS selectors (valid for page.locator) using ids, stable data-test ids, semantic tags, aria/role/name attributes — never hallucinate unseen ids. Respond with strict JSON only.';

function buildHintsPromptChunk(hints: readonly DomHintEntry[]): string {
  return hints
    .map(
      (h, i) =>
        `${i + 1}. <${h.tag}${h.id ? ` id="${h.id}"` : ''}${h.testId ? ` data-testid="${h.testId}"` : ''}` +
        `${h.role ? ` role="${h.role}"` : ''}> text="${h.textSnippet.replace(/"/g, "'")}"` +
        `${h.ariaLabel ? ` aria-label="${h.ariaLabel.replace(/"/g, "'")}"` : ''}` +
        `${h.placeholder ? ` placeholder="${h.placeholder.replace(/"/g, "'")}"` : ''}` +
        `${h.name ? ` name="${h.name}"` : ''}`,
    )
    .join('\n');
}

function locatorEngineUserPrompt(params: AiLocatorEngineInput, hintsText: string): string {
  return `Repair a flaky Playwright locator.

PAGE
- URL: ${params.url}

INTENT (what tester tried to do): ${params.intent}

ORIGINAL PLAYWRIGHT SELECTOR STRING: ${params.brokenSelector}

RUNTIME CONTEXT
${params.errorSnippet ? params.errorSnippet.slice(0, 800) : 'N/A'}

COMPACT LIVE DOM INTERACTIVE HINTS (trimmed browser scan)
${hintsText}

RULES
- Return up to 5 CSS selector strings playable via Playwright locator() — ASCII only unless attribute values require escaping.
- Order candidates from most to least probable.
- Do NOT emit Playwright chaining like getByRole — CSS only (#id, [data-testid="x"], nav button.primary).
- Prefer data-testid, stable aria-label, semantic roles via attribute selectors (button[aria-label="Save"]).

RESPONSE SCHEMA (JSON object)
{
  "candidates": [
    { "selector": "...", "rationale": "...", "confidence": 0.0 }
  ]
}`;
}

function keywordScore(entry: DomHintEntry, keywords: readonly string[]): number {
  let score = 0;
  const blob =
    `${entry.textSnippet} ${entry.ariaLabel ?? ''} ${entry.placeholder ?? ''}`.toLowerCase();
  for (const w of keywords) {
    if (blob.includes(w)) score += 1;
  }

  /** Small boost when data-test matches tokenised intent */
  const testIdLc = entry.testId?.toLowerCase() ?? '';
  for (const w of keywords) {
    if (testIdLc.includes(w)) score += 0.5;
  }

  return score;
}

/**
 * GPT-assisted ranking of locator candidates anchored to a deterministic DOM crawl.
 *
 * Intended for `{@link LocatorHealer}` after rule-based strategies attempt heals.
 */
export class AiLocatorEngine {
  /** Collect interactive-ish elements with textual / ARIA fingerprints (bounded workload). */
  static async crawlDomHints(page: Page, maxElements = 80): Promise<DomHintEntry[]> {
    return page.evaluate((maxN: number) => {
      const selectorList = [
        'button',
        'a[href]',
        '[role="button"]',
        'input:not([type="hidden"])',
        'textarea',
        'select',
        '[data-testid]',
        '[aria-label]',
        '[contenteditable="true"]',
      ].join(',');

      const nodes = Array.from(document.querySelectorAll(selectorList)).slice(0, maxN);
      const result: DomHintEntry[] = [];
      for (const el of nodes) {
        const ae = el as HTMLElement;
        const tag = ae.tagName.toLowerCase();

        let textSnippet = '';
        if ('innerText' in ae && typeof ae.innerText === 'string')
          textSnippet = ae.innerText.replace(/\s+/g, ' ').trim();

        if (!textSnippet) textSnippet = (ae.textContent ?? '').replace(/\s+/g, ' ').trim();

        textSnippet = textSnippet.slice(0, 140);

        result.push({
          tag,
          id: ae.id || undefined,
          testId: ae.getAttribute('data-testid') ?? undefined,
          ariaLabel: ae.getAttribute('aria-label') ?? undefined,
          role: ae.getAttribute('role') ?? undefined,
          placeholder: ae.getAttribute('placeholder') ?? undefined,
          name: ae.getAttribute('name') ?? undefined,
          tabIndex: ae.getAttribute('tabindex') ?? undefined,
          textSnippet,
        });
      }

      return result;
    }, maxElements);
  }

  static async suggestCandidates(
    input: AiLocatorEngineInput & { page: Page },
    opts: { hintSample?: number } = {},
  ): Promise<HealCandidate[]> {
    if (!config.ai.enabled || !aiClient.isEnabled()) return [];

    const hints = await this.crawlDomHints(input.page);
    const words = [
      ...new Set(
        input.intent
          .toLowerCase()
          .split(/\W+/)
          .filter((w) => w.length > 2),
      ),
    ];

    /** Prioritise hints that match intent wording (stable deterministic sort). */
    const sorted = [...hints].sort((a, b) => {
      const d = keywordScore(b, words) - keywordScore(a, words);

      return d !== 0 ? d : `${a.tag}-${a.textSnippet}`.localeCompare(`${b.tag}-${b.textSnippet}`);
    });

    const sampleCap = opts.hintSample ?? 55;
    const hintsPayload = sorted.slice(0, sampleCap);
    const promptPayload = locatorEngineUserPrompt(input, buildHintsPromptChunk(hintsPayload));

    const raw = await aiClient.chat(
      [
        { role: 'system', content: ENGINE_SYSTEM_PROMPT },
        { role: 'user', content: promptPayload },
      ],
      { temperature: 0.05, jsonMode: true, maxTokens: 700 },
    );

    const parsed = JSON.parse(raw) as { candidates?: HealCandidate[] };

    const out = parsed.candidates ?? [];

    return out
      .filter(
        (c): c is HealCandidate => typeof c.selector === 'string' && c.selector.trim().length > 0,
      )
      .map((c) => ({
        selector: c.selector.trim(),
        rationale: c.rationale ?? '',
        confidence: typeof c.confidence === 'number' ? c.confidence : undefined,
      }))
      .slice(0, 7);
  }
}

// AI Generated Code by Deloitte + Cursor (END)
