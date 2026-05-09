// AI Generated Code by Deloitte + Cursor (BEGIN)

import AxeBuilder from '@axe-core/playwright';

import { createLogger, type Logger } from '@utils/logger';

import type { Page } from '@playwright/test';

const log = createLogger({ module: 'axe-validator' });

/** WCAG-oriented tags understood by axe-core (extend as your policy requires). */
export type WcagAxeTag = 'wcag2a' | 'wcag2aa' | 'wcag2aaa' | 'wcag21a' | 'wcag21aa' | 'wcag22aa';

/** Axe category tags for slicing reports. */
export type AxeCategoryTag =
  | 'cat.aria'
  | 'cat.color'
  | 'cat.forms'
  | 'cat.keyboard'
  | 'cat.name-role-value';

export type AxeImpact = 'minor' | 'moderate' | 'serious' | 'critical';

export interface AxeValidatorScanOptions {
  /** Defaults: WCAG 2.0/2.1 AA-oriented tags. */
  tags?: readonly string[];
  includeSelectors?: readonly string[];
  excludeSelectors?: readonly string[];
  disableRules?: readonly string[];
  /** Restrict run to explicit rule ids (e.g. `['color-contrast']`). */
  onlyRules?: readonly string[];
}

/** Subset of axe violation fields used for reporting & filtering. */
export interface AxeViolationLite {
  id: string;
  impact: AxeImpact | null;
  description: string;
  help: string;
  helpUrl: string;
  tags: string[];
  nodes: Array<{
    target: string[];
    html?: string;
    failureSummary?: string;
  }>;
}

export interface AxeValidatorResult {
  url: string;
  timestamp: string;
  violations: AxeViolationLite[];
  passes: number;
  incomplete: number;
  inapplicable: number;
  /** Raw axe payload for reporters that need full detail. */
  raw: unknown;
}

const DEFAULT_TAGS: readonly string[] = [
  'wcag2a',
  'wcag2aa',
  'wcag21aa',
  'cat.aria',
  'cat.color',
  'cat.forms',
];

const COLOR_CONTRAST_RULES = new Set(['color-contrast']);

const LABEL_RELATED_RULES = new Set([
  'label',
  'select-name',
  'input-field-name',
  'input-button-name',
  'input-image-alt',
  'fieldset',
  'aria-input-field-name',
  'aria-toggle-field-name',
]);

/**
 * Configures and runs axe against a Playwright page — no implicit test failure
 * (use {@link AccessibilityAgent} or assertions upstream).
 */
export class AxeValidator {
  static async analyze(
    page: Page,
    opts: AxeValidatorScanOptions = {},
    logger?: Logger,
  ): Promise<AxeValidatorResult> {
    const l = logger ?? log;
    const tags = opts.tags?.length ? [...opts.tags] : [...DEFAULT_TAGS];

    let builder = new AxeBuilder({ page });

    if (opts.onlyRules?.length) {
      builder = builder.withRules([...opts.onlyRules]);
    } else {
      builder = builder.withTags(tags);
    }

    for (const sel of opts.includeSelectors ?? []) {
      builder = builder.include(sel);
    }
    for (const sel of opts.excludeSelectors ?? []) {
      builder = builder.exclude(sel);
    }
    if (opts.disableRules?.length) {
      builder = builder.disableRules([...opts.disableRules]);
    }

    l.info('Starting axe analysis', { url: page.url(), tags, onlyRules: opts.onlyRules });

    const raw = await builder.analyze();

    const violations: AxeViolationLite[] = raw.violations.map((v) => ({
      id: v.id,
      impact: (v.impact as AxeImpact | undefined) ?? null,
      description: v.description,
      help: v.help,
      helpUrl: v.helpUrl,
      tags: [...v.tags],
      nodes: v.nodes.map((n) => ({
        target: n.target.map((t) => String(t)),
        html: n.html,
        failureSummary: n.failureSummary,
      })),
    }));

    const result: AxeValidatorResult = {
      url: page.url(),
      timestamp: new Date().toISOString(),
      violations,
      passes: raw.passes.length,
      incomplete: raw.incomplete.length,
      inapplicable: raw.inapplicable.length,
      raw,
    };

    l.info('Axe analysis complete', {
      violations: violations.length,
      passes: result.passes,
      incomplete: result.incomplete,
    });

    return result;
  }

  /** Violations whose axe tags intersect the provided set (e.g. `cat.aria`). */
  static filterByAxeTags(
    violations: readonly AxeViolationLite[],
    tags: readonly string[],
  ): AxeViolationLite[] {
    const tagSet = new Set(tags);
    return violations.filter((v) => v.tags.some((t) => tagSet.has(t)));
  }

  static filterByRuleIds(
    violations: readonly AxeViolationLite[],
    ruleIds: readonly string[],
  ): AxeViolationLite[] {
    const ids = new Set(ruleIds);
    return violations.filter((v) => ids.has(v.id));
  }

  static wcagViolations(violations: readonly AxeViolationLite[]): AxeViolationLite[] {
    return violations.filter((v) => v.tags.some((t) => /^wcag\d/i.test(t)));
  }

  static ariaViolations(violations: readonly AxeViolationLite[]): AxeViolationLite[] {
    return violations.filter(
      (v) =>
        v.tags.includes('cat.aria') || /^aria-|role-|duplicate-id|^scope-|^nested-/i.test(v.id),
    );
  }

  static colorContrastViolations(violations: readonly AxeViolationLite[]): AxeViolationLite[] {
    return violations.filter((v) => COLOR_CONTRAST_RULES.has(v.id) || v.tags.includes('cat.color'));
  }

  /** Form control naming / labels (axe `cat.forms` + common label-related rules). */
  static missingLabelViolations(violations: readonly AxeViolationLite[]): AxeViolationLite[] {
    return violations.filter((v) => LABEL_RELATED_RULES.has(v.id) || v.tags.includes('cat.forms'));
  }

  static violationsByImpact(
    violations: readonly AxeViolationLite[],
    impacts: readonly AxeImpact[],
  ): AxeViolationLite[] {
    const set = new Set(impacts);
    return violations.filter((v) => v.impact && set.has(v.impact));
  }
}

// AI Generated Code by Deloitte + Cursor (END)
