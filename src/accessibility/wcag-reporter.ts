// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import { ensureDir, timestamp, writeJson, writeText } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import type { AxeValidatorResult, AxeViolationLite } from './axe-validator';

const log = createLogger({ module: 'wcag-reporter' });

export interface KeyboardNavigationStep {
  index: number;
  tag: string;
  selectorSnippet: string;
  role: string | null;
  ariaHidden: boolean;
}

export interface KeyboardNavigationReport {
  ok: boolean;
  steps: readonly KeyboardNavigationStep[];
  issues: readonly string[];
}

export interface WcagReporterOptions {
  /** Output folder; defaults to `reports/accessibility`. */
  outDir?: string;
  /** Base file name slug (timestamp appended unless `includeTimestamp` is false). */
  baseName?: string;
  includeTimestamp?: boolean;
}

export interface AccessibilityReportBundle {
  jsonPath?: string;
  htmlPath?: string;
  markdownPath?: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function groupViolationsByWcagCriterion(
  violations: readonly AxeViolationLite[],
): Map<string, AxeViolationLite[]> {
  const map = new Map<string, AxeViolationLite[]>();
  for (const v of violations) {
    const wcagTags = v.tags.filter((t) => /^wcag\d+[a]?/i.test(t));
    const keys = wcagTags.length ? wcagTags : ['untagged'];
    for (const k of keys) {
      const list = map.get(k) ?? [];
      list.push(v);
      map.set(k, list);
    }
  }
  return map;
}

function buildMarkdown(
  axe: readonly AxeViolationLite[],
  wcagGrouped: Map<string, AxeViolationLite[]>,
  keyboard?: KeyboardNavigationReport,
): string {
  const lines: string[] = [];
  lines.push('# Accessibility report');
  lines.push('');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');

  if (axe.length === 0) {
    lines.push('## WCAG / axe violations');
    lines.push('');
    lines.push('*No axe violations recorded for this scan.*');
  } else {
    lines.push('## WCAG-linked violations (axe)');
    for (const [criterion, list] of [...wcagGrouped.entries()].sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      lines.push('');
      lines.push(`### ${criterion}`);
      for (const v of list) {
        lines.push(`- **${v.id}** (${v.impact ?? 'n/a'}) — ${v.help}`);
        lines.push(`  - ${v.helpUrl}`);
        for (const n of v.nodes.slice(0, 5)) {
          lines.push(`  - Selector: \`${escapeHtml(n.target.join(' > '))}\``);
        }
        if (v.nodes.length > 5) lines.push(`  - _…and ${v.nodes.length - 5} more nodes_`);
      }
    }

    lines.push('');
    lines.push('## Flat violation list');
    for (const v of axe) {
      lines.push(`- \`${v.id}\` (${v.impact ?? 'n/a'}): ${v.help}`);
    }
  }

  if (keyboard) {
    lines.push('');
    lines.push('## Keyboard navigation');
    lines.push('');
    lines.push(`Status: **${keyboard.ok ? 'PASSED' : 'FAILED'}**`);
    lines.push(`Steps sampled: ${keyboard.steps.length}`);
    if (keyboard.issues.length) {
      lines.push('');
      keyboard.issues.forEach((issue) => lines.push(`- ${issue}`));
    }
    if (keyboard.steps.length && keyboard.steps.length <= 30) {
      lines.push('');
      lines.push('| # | Tag | Selector (truncated) |');
      lines.push('| - | --- | --- |');
      keyboard.steps.forEach((s, i) => {
        lines.push(`| ${i + 1} | ${s.tag} | \`${escapeHtml(s.selectorSnippet)}\` |`);
      });
    }
  }

  return lines.join('\n');
}

function buildHtml(
  axeViolations: readonly AxeViolationLite[],
  wcagGrouped: Map<string, AxeViolationLite[]>,
  keyboard?: KeyboardNavigationReport,
): string {
  const axeBlock = axeViolations.length
    ? [...wcagGrouped.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(
          ([crit, list]) => `
<section class="crit">
<h2>${escapeHtml(crit)}</h2>
${list
  .map(
    (v) =>
      `<article class="v"><h3>${escapeHtml(v.id)} <span class="impact">${escapeHtml(String(v.impact ?? ''))}</span></h3>
<p>${escapeHtml(v.help)}</p>
<p><a href="${escapeHtml(v.helpUrl)}" target="_blank" rel="noopener">axe help</a></p>
<ul>${v.nodes
        .slice(0, 8)
        .map(
          (n) =>
            `<li><code>${escapeHtml(n.target.join(' > '))}</code>${n.failureSummary ? `<pre>${escapeHtml(n.failureSummary)}</pre>` : ''}</li>`,
        )
        .join('\n')}</ul>
${v.nodes.length > 8 ? `<p><em>${v.nodes.length - 8} more nodes omitted</em></p>` : ''}
</article>`,
  )
  .join('\n')}
</section>`,
        )
        .join('\n')
    : '<p class="pass">No axe violations for this scan.</p>';

  const kbBlock = keyboard
    ? `<section class="kb"><h2>Keyboard navigation</h2>
<p><strong>${keyboard.ok ? 'PASSED' : 'FAILED'}</strong></p>
<ul>${keyboard.issues.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
${
  keyboard.steps.length <= 35
    ? `<table><thead><tr><th>#</th><th>Tag</th><th>Focus selector</th></tr></thead><tbody>${keyboard.steps.map((s, idx) => `<tr><td>${idx + 1}</td><td>${escapeHtml(s.tag)}</td><td><code>${escapeHtml(s.selectorSnippet)}</code></td></tr>`).join('')}</tbody></table>`
    : '<p><em>Step table omitted (large traversal)</em></p>'
}</section>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/><title>Accessibility report</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px;line-height:1.45;color:#111}
.pass{color:#065f46;background:#ecfdf5;padding:12px;border-radius:8px}
.crit{margin-bottom:28px;border-left:4px solid #2563eb;padding-left:16px}
.v{border:1px solid #e5e7eb;border-radius:10px;padding:12px;margin:12px 0;background:#fafafa}
.impact{font-size:.85rem;background:#fecaca;color:#7f1d1d;padding:2px 8px;border-radius:6px;margin-left:6px}
pre{white-space:pre-wrap;background:#fff;padding:8px;border-radius:6px;font-size:.8rem}
.kb{margin-top:32px;padding-top:20px;border-top:1px solid #e5e7eb}
table{border-collapse:collapse;width:100%;margin-top:12px}
th,td{border:1px solid #ddd;padding:8px;text-align:left}
th{background:#f3f4f6}
</style>
</head>
<body>
<h1>Accessibility report</h1>
<p>Generated ${escapeHtml(new Date().toISOString())}</p>
${axeBlock}
${kbBlock}
</body></html>`;
}

/**
 * Persist structured accessibility artefacts (JSON, HTML dashboard, Markdown summary).
 *
 * Pair with `{@link AccessibilityAgent}` (`runFullAudit`).
 */
export class WcagReporter {
  static writeBundle(input: {
    axe: AxeValidatorResult;
    keyboard?: KeyboardNavigationReport;
    options?: WcagReporterOptions;
  }): AccessibilityReportBundle {
    const outDir = path.resolve(process.cwd(), input.options?.outDir ?? 'reports/accessibility');
    ensureDir(outDir);
    const base = input.options?.baseName ?? 'a11y-suite';
    const suffix = input.options?.includeTimestamp === false ? '' : `-${timestamp()}`;
    const stem = `${base}${suffix}`;

    const jsonPath = path.join(outDir, `${stem}.json`);
    const mdPath = path.join(outDir, `${stem}.md`);
    const htmlPath = path.join(outDir, `${stem}.html`);

    const wcagGrouped = groupViolationsByWcagCriterion(input.axe.violations);

    const jsonPayload = {
      meta: { generatedAt: new Date().toISOString(), url: input.axe.url },
      axe: {
        violations: input.axe.violations,
        counts: {
          passes: input.axe.passes,
          incomplete: input.axe.incomplete,
          inapplicable: input.axe.inapplicable,
          violations: input.axe.violations.length,
        },
        wcagGrouped: Object.fromEntries(wcagGrouped),
      },
      keyboard: input.keyboard,
    };

    writeJson(jsonPath, jsonPayload);
    writeMarkdownToFile(mdPath, input.axe.violations, wcagGrouped, input.keyboard);
    writeText(htmlPath, buildHtml(input.axe.violations, wcagGrouped, input.keyboard));

    log.info('Wrote accessibility bundle', { jsonPath, htmlPath, markdownPath: mdPath });

    return { jsonPath, htmlPath, markdownPath: mdPath };
  }
}

function writeMarkdownToFile(
  mdPath: string,
  axe: readonly AxeViolationLite[],
  wcagGrouped: Map<string, AxeViolationLite[]>,
  keyboard?: KeyboardNavigationReport,
): void {
  writeText(mdPath, buildMarkdown(axe, wcagGrouped, keyboard));
}

// AI Generated Code by Deloitte + Cursor (END)
