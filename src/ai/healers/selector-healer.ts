// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';
import { createLogger } from '@utils/logger';

import { selectorHealingPrompt } from '../../prompts/healing/selector-healing.prompt';
import { aiClient } from '../clients';

import type { Locator, Page } from '@playwright/test';

const log = createLogger({ module: 'selector-healer' });

export interface HealResult {
  healed: boolean;
  selector?: string;
  rationale?: string;
}

/**
 * Attempts to repair a broken selector by asking an LLM to suggest a new one
 * based on the page's accessibility tree / visible content.
 *
 * Falls back to a no-op when AI is disabled, so tests still execute deterministically.
 */
export class SelectorHealer {
  static async heal(page: Page, brokenSelector: string, intent: string): Promise<HealResult> {
    if (!config.ai.enabled || !aiClient.isEnabled()) {
      log.debug('AI healing disabled — skipping heal', { brokenSelector });
      return { healed: false };
    }

    try {
      const snapshot = await this.captureContext(page);
      const prompt = selectorHealingPrompt({
        brokenSelector,
        intent,
        url: page.url(),
        domSnippet: snapshot.html.slice(0, 6000),
        accessibilityTree: snapshot.aria.slice(0, 4000),
      });

      const raw = await aiClient.chat(
        [
          { role: 'system', content: 'You are a senior QA automation engineer.' },
          { role: 'user', content: prompt },
        ],
        { temperature: 0.1, jsonMode: true, maxTokens: 400 },
      );

      const parsed = JSON.parse(raw) as { selector?: string; rationale?: string };
      if (!parsed.selector) {
        log.warn('AI returned no selector', { brokenSelector });
        return { healed: false };
      }

      log.info('AI proposed healed selector', {
        brokenSelector,
        proposed: parsed.selector,
      });
      return { healed: true, selector: parsed.selector, rationale: parsed.rationale };
    } catch (error) {
      log.error('AI healing failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return { healed: false };
    }
  }

  static async tryWithHealing(
    page: Page,
    selectorOrLocator: string,
    intent: string,
  ): Promise<Locator> {
    const locator = page.locator(selectorOrLocator);
    try {
      await locator.first().waitFor({ state: 'attached', timeout: 5_000 });
      return locator;
    } catch {
      const result = await this.heal(page, selectorOrLocator, intent);
      if (result.healed && result.selector) {
        return page.locator(result.selector);
      }
      throw new Error(
        `Selector "${selectorOrLocator}" not found and AI healing did not produce a working alternative.`,
      );
    }
  }

  private static async captureContext(page: Page): Promise<{ html: string; aria: string }> {
    const html = await page.content();
    let aria = '';
    try {
      const a11y = (
        page as unknown as {
          accessibility?: {
            snapshot: (opts?: { interestingOnly?: boolean }) => Promise<unknown>;
          };
        }
      ).accessibility;
      if (a11y?.snapshot) {
        const snap = await a11y.snapshot({ interestingOnly: true });
        aria = JSON.stringify(snap, null, 2);
      }
    } catch {
      aria = '';
    }
    return { html, aria };
  }
}
// AI Generated Code by Deloitte + Cursor (END)
