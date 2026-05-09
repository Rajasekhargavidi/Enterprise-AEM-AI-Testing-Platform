// AI Generated Code by Deloitte + Cursor (BEGIN)

import fs from 'node:fs';
import path from 'node:path';

import { ensureDir, timestamp, writeJson } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import type { ValidationResult } from '@analytics/validators/analytics-validator';

/** One device / one URL execution summary (serializable JSON). */
export interface MobileValidationDeviceArtifact {
  deviceId: string;
  deviceLabel: string;
  deviceCategory: string;
  url: string;
  startedAt: string;
  finishedAt: string;
  overallPassed: boolean;
  screenshots: string[];
  failures: string[];
  responsiveIssues: string[];
  touchInteractionIssues: string[];
  navigationIssues: string[];
  analyticsMatched?: boolean;
  analyticsDetail?: ValidationResult[];
  accessibilityViolationCount?: number;
  seoSignals?: Record<string, unknown>;
  visualCompared?: boolean;
}

export interface MobileValidationReportBundle {
  schema: 'mobile-validation-report@1';
  generatedAtIso: string;
  parallelWorkers?: number;
  devices: MobileValidationDeviceArtifact[];
  aggregatePassed: boolean;
}

export interface WriteMobileValidationReportOptions {
  outDir?: string;
  /** When true (default), also writes a short Markdown rollup. */
  writeMarkdownSummary?: boolean;
  logger?: Logger;
}

export class MobileReportGenerator {
  private readonly log: Logger;

  constructor(logger?: Logger) {
    this.log = logger ?? createLogger({ module: 'MobileReportGenerator' });
  }

  /** Persists JSON + optional Markdown companion under `reports/mobile/`. */
  writeArtifacts(
    bundle: MobileValidationReportBundle,
    opts: WriteMobileValidationReportOptions = {},
  ): { jsonPath: string; markdownPath?: string } {
    const outDir = path.resolve(process.cwd(), opts.outDir ?? 'reports/mobile');
    ensureDir(outDir);

    const stamp = timestamp();
    const jsonPath = path.join(outDir, `mobile-validation-${stamp}.json`);
    writeJson(jsonPath, bundle);

    let markdownPath: string | undefined;
    if (opts.writeMarkdownSummary !== false) {
      markdownPath = path.join(outDir, `mobile-validation-${stamp}.md`);
      const md = MobileReportGenerator.markdownFromBundle(bundle);
      fs.writeFileSync(markdownPath, md, 'utf8');
    }

    this.log.info('Mobile validation report written', { jsonPath, markdownPath });
    return { jsonPath, markdownPath };
  }

  static markdownFromBundle(bundle: MobileValidationReportBundle): string {
    const lines: string[] = [
      `# Mobile validation report`,
      ``,
      `- Generated: ${bundle.generatedAtIso}`,
      `- Aggregate passed: **${bundle.aggregatePassed ? 'yes' : 'no'}**`,
      ``,
    ];

    for (const d of bundle.devices) {
      lines.push(`## ${d.deviceLabel} (\`${d.deviceId}\`)`);
      lines.push('');
      lines.push(`- URL: ${d.url}`);
      lines.push(`- Passed: **${d.overallPassed ? 'yes' : 'no'}**`);
      lines.push(
        `- Failures (${d.failures.length}): ${d.failures.length ? d.failures.map((x) => `\`${x}\``).join(', ') : '—'}`,
      );
      lines.push(`- Screenshots: ${d.screenshots.length}`);
      lines.push('');
    }

    return lines.join('\n');
  }
}

// AI Generated Code by Deloitte + Cursor (END)
