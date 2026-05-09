// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import { ensureDir, timestamp, writeJson, writeText } from '@utils/helpers';
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'healing-reporter' });

export interface HealingEventRecord {
  isoTimestamp: string;
  pageUrl?: string;
  intent: string;
  blueprintSelector: string;
  healed: boolean;
  healedSelector?: string;
  strategiesAttempted: string[];
  rationale?: string;
  retryAttemptIndex?: number;
}

export interface HealingReporterOptions {
  outDir?: string;
  baseName?: string;
}

export class HealingReporter {
  private static events: HealingEventRecord[] = [];

  static capture(event: HealingEventRecord): void {
    HealingReporter.events.push(event);
    log[event.healed ? 'info' : 'warn']('Healing telemetry', {
      healed: event.healed,
      strategiesTried: event.strategiesAttempted.length,
      blueprintPreview: event.blueprintSelector.slice(0, 120),
    });
  }

  static snapshot(): HealingEventRecord[] {
    return [...HealingReporter.events];
  }

  static clear(): void {
    HealingReporter.events = [];
  }

  static writeArtifacts(opts: HealingReporterOptions = {}): {
    jsonPath: string;
    markdownPath: string;
  } {
    const outDir = path.resolve(process.cwd(), opts.outDir ?? 'reports/healing');

    ensureDir(outDir);

    const base = `${opts.baseName ?? 'healing-session'}-${timestamp()}`;

    const jsonPath = path.join(outDir, `${base}.json`);

    const mdPath = path.join(outDir, `${base}.md`);

    const entries = HealingReporter.snapshot();

    writeJson(jsonPath, { generatedAt: new Date().toISOString(), entries });

    writeText(mdPath, renderMarkdown(entries));

    log.info('Healing session artefacts flushed', { jsonPath, markdownPath: mdPath });

    HealingReporter.clear();

    return { jsonPath, markdownPath: mdPath };
  }
}

function renderMarkdown(events: HealingEventRecord[]): string {
  let table = '| Timestamp | ✓ | Blueprint | Replacement | Strategies (peek) |\n';

  table += '| --- | :---: | --- | --- | --- |\n';

  for (const e of events) {
    table += `| ${e.isoTimestamp} | ${e.healed ? 'yes' : 'no'} | \`${truncate(e.blueprintSelector)}\` | \`${truncate(e.healedSelector ?? '—')}\` | \`${truncate(e.strategiesAttempted.slice(0, 2).join(' -> '), 220)}\` |\n`;
  }

  return `# Healing report\nGenerated ${new Date().toISOString()}\n\n${table}`;
}

function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

// AI Generated Code by Deloitte + Cursor (END)
