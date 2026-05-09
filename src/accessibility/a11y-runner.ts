// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';

import { ensureDir, timestamp, writeJson } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import type { Page, TestInfo } from '@playwright/test';

const log = createLogger({ module: 'a11y-runner' });

export type WcagTag = 'wcag2a' | 'wcag2aa' | 'wcag2aaa' | 'wcag21a' | 'wcag21aa' | 'wcag22aa';

export type ImpactLevel = 'minor' | 'moderate' | 'serious' | 'critical';

export interface A11yScanOptions {
  tags?: WcagTag[];
  includeSelectors?: string[];
  excludeSelectors?: string[];
  disableRules?: string[];
  failOnImpacts?: ImpactLevel[];
  attachToReport?: boolean;
}

export interface A11yViolationSummary {
  id: string;
  impact: ImpactLevel | null;
  description: string;
  help: string;
  helpUrl: string;
  nodes: number;
  targets: string[];
}

export interface A11yScanResult {
  url: string;
  timestamp: string;
  violations: A11yViolationSummary[];
  passes: number;
  incomplete: number;
  inapplicable: number;
}

export class A11yRunner {
  static async scan(
    page: Page,
    opts: A11yScanOptions = {},
    testInfo?: TestInfo,
  ): Promise<A11yScanResult> {
    const tags = opts.tags ?? ['wcag2a', 'wcag2aa', 'wcag21aa'];
    log.info('Running accessibility scan', { url: page.url(), tags });

    let builder = new AxeBuilder({ page }).withTags(tags);
    if (opts.includeSelectors?.length) {
      for (const sel of opts.includeSelectors) builder = builder.include(sel);
    }
    if (opts.excludeSelectors?.length) {
      for (const sel of opts.excludeSelectors) builder = builder.exclude(sel);
    }
    if (opts.disableRules?.length) {
      builder = builder.disableRules(opts.disableRules);
    }

    const results = await builder.analyze();

    const summary: A11yScanResult = {
      url: page.url(),
      timestamp: new Date().toISOString(),
      violations: results.violations.map((v) => ({
        id: v.id,
        impact: (v.impact as ImpactLevel | undefined) ?? null,
        description: v.description,
        help: v.help,
        helpUrl: v.helpUrl,
        nodes: v.nodes.length,
        targets: v.nodes.flatMap((n) => n.target.map((t) => String(t))),
      })),
      passes: results.passes.length,
      incomplete: results.incomplete.length,
      inapplicable: results.inapplicable.length,
    };

    const reportDir = path.resolve(process.cwd(), 'reports/accessibility');
    ensureDir(reportDir);
    const outFile = path.join(reportDir, `a11y-${timestamp()}.json`);
    writeJson(outFile, { ...summary, fullViolations: results.violations });

    if (testInfo && opts.attachToReport !== false) {
      await testInfo.attach('accessibility-report.json', {
        body: JSON.stringify({ ...summary, fullViolations: results.violations }, null, 2),
        contentType: 'application/json',
      });
    }

    const failOnImpacts = opts.failOnImpacts ?? ['critical', 'serious'];
    const blocking = summary.violations.filter((v) => v.impact && failOnImpacts.includes(v.impact));

    log.info('Accessibility scan complete', {
      total: summary.violations.length,
      blocking: blocking.length,
      passes: summary.passes,
    });

    if (blocking.length > 0) {
      const message = `${blocking.length} accessibility violation(s) at impact ${failOnImpacts.join('/')}: ${blocking
        .map((v) => `${v.id} (${v.impact})`)
        .join(', ')}`;
      throw new Error(message);
    }

    return summary;
  }
}
// AI Generated Code by Deloitte + Cursor (END)
