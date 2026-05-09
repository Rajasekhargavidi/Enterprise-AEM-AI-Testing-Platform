// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import { ensureDir, timestamp, writeJson, writeText } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import type { PixelComparisonResult } from './screenshot-comparator';

const log = createLogger({ module: 'visual-reporter' });

export interface VisualReporterOptions {
  outDir?: string;
  baseName?: string;
  includeTimestamp?: boolean;
}

export interface VisualSuiteReportPayload {
  meta: {
    generatedAt: string;
    pageUrl?: string;
    figmaFileKey?: string;
  };
  cases: VisualCasePayload[];
}

export interface VisualCasePayload {
  name: string;
  viewport?: { width: number; height: number };
  pixel?: PixelComparisonResult;
  typography?: FontCheckPayload;
  layout?: LayoutCheckPayload;
  passed?: boolean;
  failures: string[];
}

export interface FontCheckPayload {
  ok: boolean;
  mismatches: Array<{
    selector: string;
    figmaNodeId?: string;
    issue: string;
  }>;
}

export interface LayoutCheckPayload {
  ok: boolean;
  issues: string[];
  figmaItemSpacing?: number;
  domGapPX?: number;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHtml(payload: VisualSuiteReportPayload): string {
  const rows = payload.cases
    .map((c) => {
      const status = c.passed
        ? '<span style="color:green;font-weight:bold">PASS</span>'
        : '<span style="color:#b45309;font-weight:bold">FAIL</span>';
      const ratio = c.pixel ? `${(c.pixel.mismatchRatio * 100).toFixed(2)}%` : '—';
      const layout = c.layout ? (c.layout.ok ? 'layout OK' : c.layout.issues.join('; ')) : '—';
      const typo = c.typography
        ? c.typography.ok
          ? 'typography OK'
          : `${c.typography.mismatches.length} mismatch(es)`
        : '—';

      const failures =
        c.failures.length === 0
          ? ''
          : `<ul>${c.failures.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`;

      return `<tr><td>${escapeHtml(c.name)}</td><td>${status}</td><td>${ratio}</td><td>${escapeHtml(layout)}</td><td>${escapeHtml(typo)}</td></tr>${failures ? `<tr><td colspan="5">${failures}</td></tr>` : ''}`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"/><title>Visual / Figma report</title>
<style>
body{font-family:system-ui;margin:24px;line-height:1.45}
table{border-collapse:collapse;width:100%;margin-top:16px}
th,td{border:1px solid #ddd;padding:8px;text-align:left}
th{background:#f9fafb}
ul{margin:4px 0;padding-left:20px;color:#92400e}
</style></head>
<body>
<h1>Visual comparison report</h1>
<p>Generated ${escapeHtml(payload.meta.generatedAt)}</p>
${payload.meta.pageUrl ? `<p>URL: <code>${escapeHtml(payload.meta.pageUrl)}</code></p>` : ''}
${payload.meta.figmaFileKey ? `<p>Figma file: <code>${escapeHtml(payload.meta.figmaFileKey)}</code></p>` : ''}
<table>
<thead><tr><th>Case</th><th>Status</th><th>Pixel Δ</th><th>Layout</th><th>Typography</th></tr></thead>
<tbody>${rows}</tbody>
</table>
</body></html>`;
}

/** Persist JSON + HTML visual regression artefacts (screenshots optionally attached externally). */
export class VisualReporter {
  static writeBundle(
    payload: VisualSuiteReportPayload,
    options: VisualReporterOptions = {},
  ): {
    jsonPath: string;
    htmlPath: string;
  } {
    const outDir = path.resolve(process.cwd(), options.outDir ?? 'reports/visual');
    ensureDir(outDir);
    const base = options.baseName ?? 'visual-figma';
    const sfx = options.includeTimestamp === false ? '' : `-${timestamp()}`;
    const stem = `${base}${sfx}`;
    const jsonPath = path.join(outDir, `${stem}.json`);
    const htmlPath = path.join(outDir, `${stem}.html`);

    writeJson(jsonPath, payload);
    writeText(htmlPath, buildHtml(payload));
    log.info('Wrote visual report bundle', { jsonPath, htmlPath });
    return { jsonPath, htmlPath };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
