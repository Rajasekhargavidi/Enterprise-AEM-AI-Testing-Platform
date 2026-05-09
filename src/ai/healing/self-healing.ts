// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import { ensureDir, fileExists, readJson, slugify, sleep, writeJson } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import { HealingReporter } from './healing-reporter';
import { extractErrorSnippet, isLikelyLocatorFailure, LocatorHealer } from './locator-healer';

import type { HealingReporterOptions } from './healing-reporter';
import type { Locator, Page } from '@playwright/test';

const log = createLogger({ module: 'self-healing' });

const STORE_VERSION = 1 as const;

export interface HealedLocatorEntry {
  healedSelector: string;
  updatedIso: string;
  intent: string;
  blueprintSelector: string;
  pageUrlHint?: string;
  rationale?: string;
}

export interface HealedLocatorRoot {
  version: typeof STORE_VERSION;
  entries: Record<string, HealedLocatorEntry>;
}

export interface SelfHealingOptions {
  /** JSON store for successful heals (merged on write). */
  storePath?: string;
  /** Total attempts including the first try. Default 3. */
  maxAttempts?: number;
  /** Back-off between attempts (ms). Default 350. */
  retryDelayMs?: number;
  logger?: Logger;
  /** When true, call {@link HealingReporter.writeArtifacts} after each successful `runWithHeal` */
  persistReporterSnapshots?: boolean;
  reporter?: HealingReporterOptions;
}

/** Deterministic persistence key blending intent + blueprint + pathname. */

export function buildHealingStoreKey(
  pageUrl: string,
  blueprintSelector: string,
  intent: string,
): string {
  let pathname = '/';

  try {
    pathname = new URL(pageUrl).pathname || '/';
  } catch {
    pathname = 'unknown-route';
  }

  return [slugify(intent), slugify(blueprintSelector), slugify(pathname)].join('::');
}

export function resolveHealingStorePath(relative?: string): string {
  return path.resolve(process.cwd(), relative ?? 'reports/healing/healed-locators.json');
}

export function loadHealedLocatorStore(absPath: string): HealedLocatorRoot {
  if (!fileExists(absPath)) return { version: STORE_VERSION, entries: {} };

  try {
    const raw = readJson<Partial<HealedLocatorRoot>>(absPath);

    if (raw.version === STORE_VERSION && raw.entries && typeof raw.entries === 'object')
      return { version: STORE_VERSION, entries: { ...raw.entries } };
  } catch {
    log.warn('Healed locator store unreadable — starting fresh', { absPath });
  }

  return { version: STORE_VERSION, entries: {} };
}

export function saveHealedLocatorStore(absPath: string, root: HealedLocatorRoot): void {
  ensureDir(path.dirname(absPath));

  writeJson(absPath, root);
}

/** Merge entry into disk store (read-modify-write). */

export function mergeHealedEntry(
  absPath: string,
  key: string,
  entry: HealedLocatorEntry,
): HealedLocatorRoot {
  const root = loadHealedLocatorStore(absPath);

  root.entries[key] = entry;

  saveHealedLocatorStore(absPath, root);

  return root;
}

export interface RunWithHealInput<T> {
  blueprintSelector: string;
  intent: string;
  act: (locator: Locator) => Promise<T>;
}

/** High-level façade: preload store → retry with heuristic + AI ladder → persist → telemetry. */

export class SelfHealing {
  readonly page: Page;

  readonly storeAbsPath: string;

  readonly maxAttempts: number;

  readonly retryDelayMs: number;

  private readonly healLogger: Logger;

  readonly persistReporterSnapshots: boolean;

  readonly reporterOpts?: HealingReporterOptions;

  constructor(page: Page, opts: SelfHealingOptions = {}) {
    this.page = page;

    this.storeAbsPath = resolveHealingStorePath(opts.storePath);

    this.maxAttempts = opts.maxAttempts ?? 3;

    this.retryDelayMs = opts.retryDelayMs ?? 350;

    this.healLogger = opts.logger ?? log;

    this.persistReporterSnapshots = opts.persistReporterSnapshots ?? false;

    this.reporterOpts = opts.reporter;
  }

  peekStoredSelector(
    pageUrl: string,
    blueprintSelector: string,
    intent: string,
  ): string | undefined {
    const root = loadHealedLocatorStore(this.storeAbsPath);

    const direct =
      root.entries[buildHealingStoreKey(pageUrl, blueprintSelector, intent)]?.healedSelector;

    if (direct) return direct;

    /** Fallback: ignore pathname so cross-route intents still resolve */
    const compactKey = `${slugify(intent)}::${slugify(blueprintSelector)}`;

    for (const [k, v] of Object.entries(root.entries))
      if (k === compactKey || k.startsWith(`${compactKey}::`)) return v.healedSelector;

    return undefined;
  }

  lookupCachedHeal(
    pageUrl: string,
    blueprintSelector: string,
    intent: string,
  ): HealedLocatorEntry | undefined {
    const root = loadHealedLocatorStore(this.storeAbsPath);

    const key = buildHealingStoreKey(pageUrl, blueprintSelector, intent);

    return root.entries[key];
  }

  /** Run `act` against `blueprintSelector`, healing + persisting when Playwright rejects the locator. */

  async runWithHeal<T>(input: RunWithHealInput<T>): Promise<T> {
    const url = SelfHealing.safePageUrl(this.page);

    let selector = input.blueprintSelector;

    const preload = this.peekStoredSelector(url, input.blueprintSelector, input.intent);

    const strategiesBaseline: string[] = ['blueprint'];

    if (preload) {
      selector = preload;

      strategiesBaseline.push(`store-hit:${preload.slice(0, 80)}`);
    }

    let lastError: unknown;
    let lastHealRationale: string | undefined;

    const maxIdx = Math.max(this.maxAttempts - 1, 0);

    for (let attempt = 0; attempt <= maxIdx; attempt++) {
      try {
        const loc = this.page.locator(selector);

        const outcome = await input.act(loc);

        const usedAlternateSelector = selector !== input.blueprintSelector;

        HealingReporter.capture({
          isoTimestamp: new Date().toISOString(),
          pageUrl: url,
          intent: input.intent,
          blueprintSelector: input.blueprintSelector,
          healed: usedAlternateSelector,
          healedSelector: usedAlternateSelector ? selector : undefined,
          strategiesAttempted: strategiesBaseline.concat(`attempt-${attempt + 1}`),
          rationale: usedAlternateSelector
            ? [`resolved with selector: ${selector.slice(0, 160)}`, lastHealRationale]
                .filter(Boolean)
                .join(' | ')
            : undefined,
          retryAttemptIndex: attempt,
        });

        if (usedAlternateSelector) this.persistHeal(url, input, selector, lastHealRationale);

        if (this.persistReporterSnapshots) HealingReporter.writeArtifacts(this.reporterOpts);

        return outcome;
      } catch (err) {
        lastError = err;

        strategiesBaseline.push(extractErrorSnippet(err).slice(0, 200));

        HealingReporter.capture({
          isoTimestamp: new Date().toISOString(),
          pageUrl: url,
          intent: input.intent,
          blueprintSelector: input.blueprintSelector,
          healed: false,
          strategiesAttempted: [...strategiesBaseline],
          rationale: extractErrorSnippet(err).slice(0, 280),
          retryAttemptIndex: attempt,
        });

        if (!isLikelyLocatorFailure(err)) throw err;

        if (attempt >= maxIdx) throw err;

        await sleep(this.retryDelayMs * (attempt + 1));

        const heal = await LocatorHealer.heal({
          page: this.page,
          brokenSelector: selector,

          intent: input.intent,

          error: err,
        });

        strategiesBaseline.push(...heal.strategiesAttempted);

        if (!heal.healed || !heal.locatorString) throw err;

        selector = heal.locatorString;

        lastHealRationale = heal.rationale;

        HealingReporter.capture({
          isoTimestamp: new Date().toISOString(),
          pageUrl: url,
          intent: input.intent,
          blueprintSelector: input.blueprintSelector,
          healed: true,
          healedSelector: selector,
          strategiesAttempted: [...strategiesBaseline, 'locator-heal-success'],
          rationale: heal.rationale,
          retryAttemptIndex: attempt,
        });

        strategiesBaseline.push('retry-after-heal');
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error(String(lastError ?? 'unknown failure'));
  }

  private persistHeal(
    pageUrl: string,
    input: RunWithHealInput<unknown>,
    locatorString: string,
    rationale?: string,
  ) {
    const key = buildHealingStoreKey(pageUrl, input.blueprintSelector, input.intent);

    mergeHealedEntry(this.storeAbsPath, key, {
      healedSelector: locatorString,
      intent: input.intent,
      blueprintSelector: input.blueprintSelector,
      pageUrlHint: pageUrl,

      rationale,

      updatedIso: new Date().toISOString(),
    });

    this.healLogger.info('Persisted healed locator', { key, preview: locatorString.slice(0, 120) });
  }

  static safePageUrl(page: Page): string {
    try {
      return page.url();
    } catch {
      return 'about:blank';
    }
  }
}

/** Functional helper when you prefer not to instantiate {@link SelfHealing}. */

export async function runWithSelfHeal<T>(
  page: Page,
  opts: SelfHealingOptions,
  input: RunWithHealInput<T>,
): Promise<T> {
  const sh = new SelfHealing(page, opts);

  return sh.runWithHeal(input);
}

// AI Generated Code by Deloitte + Cursor (END)
