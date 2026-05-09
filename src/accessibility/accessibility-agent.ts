// AI Generated Code by Deloitte + Cursor (BEGIN)

import { readFile } from 'node:fs/promises';

import { sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import {
  AxeValidator,
  type AxeImpact,
  type AxeValidatorResult,
  type AxeValidatorScanOptions,
  type AxeViolationLite,
} from './axe-validator';
import {
  WcagReporter,
  type AccessibilityReportBundle,
  type KeyboardNavigationReport,
  type KeyboardNavigationStep,
  type WcagReporterOptions,
} from './wcag-reporter';

import type { Page, TestInfo } from '@playwright/test';

export interface AccessibilityAgentOptions {
  logger?: Logger;
}

export interface KeyboardNavigationRunOptions {
  /** Maximum Tab key presses. Default 48. */
  maxTabStops?: number;
  /** Delay after each Tab for focus outline / JS handlers. Default 40ms. */
  settleMs?: number;
}

export interface AccessibilityFullAuditOptions {
  axe?: AxeValidatorScanOptions;
  keyboard?: KeyboardNavigationRunOptions;
  /** Defaults to critical + serious when `throwOnFailure` or manual checks use it. */
  failOnImpacts?: readonly AxeImpact[];
  /** Emit JSON / HTML / Markdown via {@link WcagReporter.writeBundle}. */
  writeReports?: boolean | WcagReporterOptions;
  /** Attach JSON bundle to Playwright test report when provided. */
  testInfo?: TestInfo;
  /** When true, throws if blocking axe impacts exist or keyboard sweep reports issues. Default false. */
  throwOnFailure?: boolean;
}

export interface AccessibilityFullAuditResult {
  ok: boolean;
  axe: AxeValidatorResult;
  slices: {
    wcag: AxeViolationLite[];
    aria: AxeViolationLite[];
    contrast: AxeViolationLite[];
    labels: AxeViolationLite[];
  };
  keyboard: KeyboardNavigationReport;
  reports?: AccessibilityReportBundle;
  blockingViolations: AxeViolationLite[];
}

/**
 * High-level accessibility workflow: axe-core WCAG/ARIA/contrast/label signals plus a Tab-order sanity sweep,
 * with optional HTML / JSON / Markdown reporting.
 */
export class AccessibilityAgent {
  private readonly log: Logger;

  constructor(
    private readonly page: Page,
    opts: AccessibilityAgentOptions = {},
  ) {
    this.log = opts.logger ?? createLogger({ module: 'AccessibilityAgent' });
  }

  /** Full axe pass (WCAG + category tags) with optional rule scoping. */
  async runAxeScan(opts: AxeValidatorScanOptions = {}): Promise<AxeValidatorResult> {
    return AxeValidator.analyze(this.page, opts, this.log);
  }

  /** Keyboard-only validation (does not replace axe `cat.keyboard` rules — complements them). */
  async validateKeyboardNavigation(
    opts: KeyboardNavigationRunOptions = {},
  ): Promise<KeyboardNavigationReport> {
    const issues: string[] = [];
    const steps: KeyboardNavigationStep[] = [];
    const max = Math.max(opts.maxTabStops ?? 48, 1);
    const settleMs = Math.max(opts.settleMs ?? 40, 0);

    await this.page.evaluate(() => window.scrollTo(0, 0));

    let repeatStreak = 0;
    let lastKey = '';

    for (let i = 0; i < max; i += 1) {
      const snap = await this.page.evaluate(() => {
        const el = document.activeElement;
        if (!el) return null;
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : '';
        const role = el.getAttribute('role');
        const ariaHidden = el.getAttribute('aria-hidden') === 'true';
        const snippet = `${tag}${id}`.slice(0, 200);
        return { tag, selectorSnippet: snippet || tag, role, ariaHidden };
      });

      if (!snap) {
        issues.push('Active element was null during keyboard traversal.');
        break;
      }

      steps.push({
        index: i,
        tag: snap.tag,
        selectorSnippet: snap.selectorSnippet,
        role: snap.role,
        ariaHidden: snap.ariaHidden,
      });

      if (snap.ariaHidden) {
        issues.push(`Focused element is aria-hidden=true (${snap.selectorSnippet}).`);
      }

      const key = snap.selectorSnippet;
      repeatStreak = key === lastKey ? repeatStreak + 1 : 0;
      lastKey = key;
      if (repeatStreak > 6) {
        issues.push(
          'Possible focus trap — the same element retained focus across multiple Tab presses.',
        );
        break;
      }

      await this.page.keyboard.press('Tab');
      await sleep(settleMs);
    }

    const interactiveSteps = steps.filter((s) => !['html', 'body'].includes(s.tag));
    if (interactiveSteps.length === 0) {
      issues.push(
        'No interactive elements received focus during the Tab sweep (only document chrome).',
      );
    }

    const ok = issues.length === 0;
    return { ok, steps, issues };
  }

  /**
   * Aggregates WCAG (axe), ARIA-tagged findings, color-contrast, missing-label rules, and keyboard traversal.
   */
  async runFullAudit(
    opts: AccessibilityFullAuditOptions = {},
  ): Promise<AccessibilityFullAuditResult> {
    const axe = await AxeValidator.analyze(this.page, opts.axe ?? {}, this.log);

    const slices = {
      wcag: AxeValidator.wcagViolations(axe.violations),
      aria: AxeValidator.ariaViolations(axe.violations),
      contrast: AxeValidator.colorContrastViolations(axe.violations),
      labels: AxeValidator.missingLabelViolations(axe.violations),
    };

    const keyboard = await this.validateKeyboardNavigation(opts.keyboard ?? {});

    const failOnImpacts = opts.failOnImpacts ?? (['critical', 'serious'] as const);

    const blockingViolations =
      failOnImpacts.length === 0
        ? []
        : AxeValidator.violationsByImpact(axe.violations, [...failOnImpacts]);

    const ok = blockingViolations.length === 0 && keyboard.ok;

    let reports: AccessibilityReportBundle | undefined;
    if (opts.writeReports) {
      const reporterOpts = typeof opts.writeReports === 'object' ? opts.writeReports : undefined;
      reports = WcagReporter.writeBundle({
        axe,
        keyboard,
        options: reporterOpts,
      });

      if (opts.testInfo && reports.jsonPath !== undefined) {
        const body = await readFile(reports.jsonPath);
        await opts.testInfo.attach('accessibility-suite.json', {
          body,
          contentType: 'application/json',
        });
      }

      if (opts.testInfo && reports.markdownPath !== undefined) {
        const md = await readFile(reports.markdownPath);
        await opts.testInfo.attach('accessibility-suite.md', {
          body: md,
          contentType: 'text/markdown',
        });
      }
    }

    if (opts.throwOnFailure && !ok) {
      const parts: string[] = [];
      if (blockingViolations.length) {
        parts.push(
          `${blockingViolations.length} axe violation(s): ${blockingViolations.map((v) => v.id).join(', ')}`,
        );
      }
      if (!keyboard.ok) {
        parts.push(`Keyboard issues: ${keyboard.issues.join('; ')}`);
      }
      throw new Error(parts.join(' | ') || 'Accessibility audit failed');
    }

    this.log.info('Accessibility full audit complete', {
      ok,
      axeViolations: axe.violations.length,
      keyboardOk: keyboard.ok,
    });

    return { ok, axe, slices, keyboard, reports, blockingViolations };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
