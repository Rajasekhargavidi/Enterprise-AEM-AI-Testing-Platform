// AI Generated Code by Deloitte + Cursor (BEGIN)

import { createLogger } from '@utils/logger';

import { AiLocatorEngine } from './ai-locator-engine';

import type { AiLocatorEngineInput } from './ai-locator-engine';
import type { Locator, Page } from '@playwright/test';

const log = createLogger({ module: 'locator-healer' });

export interface LocatorHealInput {
  page: Page;
  brokenSelector: string;
  intent: string;
  error?: unknown;
}

export interface LocatorHealResult {
  healed: boolean;
  locatorString?: string;
  strategiesAttempted: string[];
  rationale?: string;
}

export function extractErrorSnippet(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error ?? '');
}

export function isLikelyLocatorFailure(error: unknown): boolean {
  const text = extractErrorSnippet(error).toLowerCase();
  return [
    'waiting for locator',
    'strict mode violation',
    'could not resolve',
    'element is not attached',
    'locator:',
    'timed out',
    'timeout',
  ].some((n) => text.includes(n));
}

function escapeInsideDoubleQuotes(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '');
}

function phrasesFromIntent(intent: string): string[] {
  const out: string[] = [];
  for (const m of intent.matchAll(/"([^"]{2,80})"/g)) out.push(m[1]!.trim());
  for (const m of intent.matchAll(/'([^']{2,80})'/g)) out.push(m[1]!.trim());
  intent
    .split(/\s+/)
    .map((tok) => tok.replace(/[^\w'-]/g, ''))
    .filter((tok) => tok.length > 3)
    .slice(0, 6)
    .forEach((t) => out.push(t));

  return [...new Set(out.map((x) => x.trim()).filter(Boolean))].slice(0, 14);
}

function splitAncestorChain(sel: string): { ancestor?: string; leaf?: string } {
  const flow = sel
    .split(/>>/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (flow.length >= 2)
    return { ancestor: flow.slice(0, -1).join(' >> '), leaf: flow[flow.length - 1] };

  const chevron = sel
    .split('>')
    .map((p) => p.trim())
    .filter(Boolean);
  if (chevron.length >= 2)
    return { ancestor: chevron.slice(0, -1).join(' > '), leaf: chevron[chevron.length - 1] };

  return { leaf: sel.trim() };
}

async function locatorLooksResolvable(
  selector: string,
  page: Page,
  timeoutMs = 2_800,
): Promise<boolean> {
  const needle = selector.trim();
  if (!needle || needle === '*' || /^html$|^body$/i.test(needle)) return false;

  try {
    const root = page.locator(needle);
    const qty = await root.count();
    if (qty === 0) return false;
    if (qty > 45 && !needle.includes('>>')) return false;

    await root.first().waitFor({ state: 'visible', timeout: timeoutMs });
    return true;
  } catch {
    try {
      await page.locator(needle).first().waitFor({ state: 'attached', timeout: 2_000 });
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Deterministic heals (**data-test**, **scoped chains**, **:has-text**, **aria/title**, **placeholder**,
 * neighbourhood scoring) culminating in **`AiLocatorEngine`** GPT candidates.
 */
export class LocatorHealer {
  static async heal(input: LocatorHealInput): Promise<LocatorHealResult> {
    const tried: string[] = [];
    const { page, intent } = input;

    const broken = input.brokenSelector.trim();

    const snippets = phrasesFromIntent(intent);

    const scopeTags = ['button', 'a', '[role="button"]', '[role="link"]', '[role="tab"]'];

    const dtRegex = /\bdata-testid=["']([^"'\\]+)["']|\[data-testid=["']([^"'\\]+)["']\]/.exec(
      broken,
    );

    const testIdCaptured = dtRegex?.[1] ?? dtRegex?.[2];

    if (testIdCaptured) {
      const sel = `[data-testid="${escapeInsideDoubleQuotes(testIdCaptured)}"]`;

      tried.push(sel);

      if (await locatorLooksResolvable(sel, page)) {
        return {
          healed: true,

          locatorString: sel,

          strategiesAttempted: tried,

          rationale: 'Rebuilt locator from blueprint data-testid.',
        };
      }
    }

    const ancestry = splitAncestorChain(broken);

    if (ancestry.ancestor && ancestry.leaf) {
      const base = `${ancestry.ancestor.trim()} >> ${ancestry.leaf.trim()}`;

      tried.push(base);

      if (await locatorLooksResolvable(base, page))
        return {
          healed: true,
          locatorString: base,
          strategiesAttempted: tried,
          rationale: 'Rehydrated ancestral chain.',
        };

      for (const phrase of snippets.slice(0, 5)) {
        const layered = `${ancestry.ancestor.trim()} >> ${ancestry.leaf.trim()}:has-text("${escapeInsideDoubleQuotes(phrase)}")`;

        tried.push(layered);

        if (await locatorLooksResolvable(layered, page))
          return {
            healed: true,

            locatorString: layered,

            strategiesAttempted: tried,

            rationale: 'Scoped descendant anchored with textual phrase.',
          };
      }

      for (const phrase of snippets.slice(0, 4)) {
        for (const tag of scopeTags) {
          const alt = `${ancestry.ancestor.trim()} >> ${tag}:has-text("${escapeInsideDoubleQuotes(phrase)}")`;

          tried.push(alt);

          if (await locatorLooksResolvable(alt, page))
            return {
              healed: true,

              locatorString: alt,

              strategiesAttempted: tried,

              rationale: 'Scoped tag + textual anchor near ancestral context.',
            };
        }
      }
    }

    for (const phrase of snippets.slice(0, 6)) {
      const ariaSel = `[aria-label*="${escapeInsideDoubleQuotes(phrase)}"]`;

      tried.push(ariaSel);

      if (await locatorLooksResolvable(ariaSel, page))
        return {
          healed: true,
          locatorString: ariaSel,
          strategiesAttempted: tried,
          rationale: 'Aria-label heuristic.',
        };

      const titleSel = `[title*="${escapeInsideDoubleQuotes(phrase)}"]`;

      tried.push(titleSel);

      if (await locatorLooksResolvable(titleSel, page))
        return {
          healed: true,
          locatorString: titleSel,
          strategiesAttempted: tried,
          rationale: 'Title attribute heuristic.',
        };
    }

    for (const phrase of snippets.slice(0, 6)) {
      for (const tag of scopeTags) {
        const hasTextLocator = `${tag}:has-text("${escapeInsideDoubleQuotes(phrase)}")`;

        tried.push(hasTextLocator);

        const qty = await page.locator(hasTextLocator).count();

        if (qty === 0 || qty >= 34) continue;

        if (await locatorLooksResolvable(hasTextLocator, page))
          return {
            healed: true,

            locatorString: hasTextLocator,

            strategiesAttempted: tried,

            rationale: 'Phrase match on actionable tag family.',
          };
      }
    }

    const phMatch =
      /\bplaceholder\s*=\s*["']([^"'\\]+)["']|\[placeholder\*?=["']([^"'\\]+)["']\]/.exec(broken) ??
      /\bplaceholder=["']([^"'\\]+)["']/.exec(broken);

    const phVal = phMatch?.[1] ?? phMatch?.[2]?.trim();

    if (phVal) {
      const phSel = `input[placeholder="${escapeInsideDoubleQuotes(phVal)}"], textarea[placeholder="${escapeInsideDoubleQuotes(phVal)}"]`;

      tried.push(phSel);

      if (await locatorLooksResolvable(phSel, page))
        return {
          healed: true,
          locatorString: phSel,
          strategiesAttempted: tried,
          rationale: 'Placeholder-guided heal.',
        };
    }

    /** Score interactives overlapping intent wording */
    const domPick = await page.evaluate((needleList: readonly string[]) => {
      const elems = Array.from(
        document.querySelectorAll('button, [role="button"], a[href], input, textarea'),
      );

      let bestScore = 0;

      let pick = '';

      for (const el of elems) {
        const ae = el as HTMLElement;

        const blob = `${ae.innerText ?? ''} ${ae.getAttribute('aria-label') ?? ''} ${ae.getAttribute('placeholder') ?? ''}`;
        const loweredBlob = blob.toLowerCase();

        let score = 0;

        for (const w of needleList) {
          const n = w.toLowerCase();

          if (n.length && loweredBlob.includes(n)) score += 1;
        }

        if (score <= bestScore) continue;

        let selector = '';

        const testAttr = ae.getAttribute('data-testid');

        if (testAttr) selector = `[data-testid="${testAttr.replace(/"/g, '\\"')}"]`;
        else {
          const idAttr = ae.getAttribute('id');

          if (idAttr && /^[\w.-]+$/u.test(idAttr)) selector = `#${idAttr}`;
          else {
            const ariaTxt = ae.getAttribute('aria-label');

            if (ariaTxt && ariaTxt.trim().length < 140)
              selector = `${ae.tagName.toLowerCase()}[aria-label="${ariaTxt.replace(/"/g, '\\"')}"]`;
          }
        }

        if (!selector) continue;

        bestScore = score;

        pick = selector;
      }

      return pick;
    }, snippets);

    if (domPick) {
      tried.push(`nearby:${domPick}`);

      if (await locatorLooksResolvable(domPick, page))
        return {
          healed: true,

          locatorString: domPick,

          strategiesAttempted: tried,

          rationale: 'Intent overlap scored against nearby actionable element.',
        };
    }

    const aiHints: AiLocatorEngineInput & { page: Page } = {
      page,

      brokenSelector: broken,

      intent,

      url: page.url(),

      errorSnippet: extractErrorSnippet(input.error),
    };

    for (const cand of await AiLocatorEngine.suggestCandidates(aiHints)) {
      tried.push(`ai:${cand.selector}`);

      if (await locatorLooksResolvable(cand.selector, page))
        return {
          healed: true,

          locatorString: cand.selector,

          strategiesAttempted: tried,

          rationale: cand.rationale ?? 'AI-ranked locator validated visually/attached.',
        };
    }

    log.warn('Locator healing exhausted ladders', {
      attempted: tried.length,

      blueprint: broken.slice(0, 200),
    });

    return { healed: false, strategiesAttempted: tried };
  }

  static async healToLocator(input: LocatorHealInput): Promise<Locator | undefined> {
    const res = await LocatorHealer.heal(input);

    if (!res.healed || !res.locatorString) return undefined;

    return input.page.locator(res.locatorString);
  }
}

// AI Generated Code by Deloitte + Cursor (END)
