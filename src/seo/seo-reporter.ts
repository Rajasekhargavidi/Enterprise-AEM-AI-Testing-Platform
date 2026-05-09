// AI Generated Code by Deloitte + Cursor (BEGIN)

import path from 'node:path';

import { ensureDir, timestamp, writeJson, writeText } from '@utils/helpers';

import type { HeadMetadataSlice, MetadataValidatorPolicy, SeoIssue } from './metadata-validator';
import type { JsonLdSnippet, StructuredDataPolicy } from './schema-validator';
import type { ConsoleIssue } from '@publish/console-monitor';

export interface SeoPageAuditRecord {
  readonly url: string;
  readonly fetchedAtIso: string;
  readonly depth: number;
  readonly navigation: { ok: boolean; httpStatus?: number };
  readonly metadataSlice: HeadMetadataSlice;
  readonly structuredSnippets: JsonLdSnippet[];
  readonly consolidatedIssues: SeoIssue[];
  readonly seoConsoleSignals: ConsoleIssue[];

  readonly buckets: {
    metadata: SeoIssue[];
    structured: SeoIssue[];
    console: SeoIssue[];

    sitemap: SeoIssue[];

    aggregate?: SeoIssue[];
  };
}

export interface SeoCoverageSummary {
  totals: { pagesVisited: number; errors: number; warnings: number; info: number };

  duplicateTitles: Array<{ title: string; occurrences: number }>;

  duplicateDescriptions: Array<{ descriptionSnippet: string; occurrences: number }>;
}

export interface SeoCoverageBundle {
  seeds: readonly string[];

  completedAtIso: string;

  policyEcho: { metadataPolicyId: string; structuredPolicyId: string };

  pages: SeoPageAuditRecord[];

  summary: SeoCoverageSummary;

  aiBrief?: Record<string, unknown>;
}

export interface SeoReporterArtifacts {
  jsonPath: string;

  markdownPath: string;
}

export interface SeoReporterOptions {
  outDir?: string;

  baseFileName?: string;
}

function policyFingerprint(label: string, policy: MetadataValidatorPolicy | StructuredDataPolicy) {
  return `${label}:${Object.keys(policy).sort().join(',')}`;
}

function summarise(records: SeoPageAuditRecord[]): SeoCoverageSummary {
  const titleMap = new Map<string, number>();

  const descMap = new Map<string, number>();

  let errors = 0;

  let warns = 0;

  let infos = 0;

  records.forEach((row) => {
    const titleKey = row.metadataSlice.title?.trim();

    if (titleKey) titleMap.set(titleKey, (titleMap.get(titleKey) ?? 0) + 1);

    const descKey = row.metadataSlice.metaName.description?.trim().slice(0, 240);

    if (descKey) descMap.set(descKey, (descMap.get(descKey) ?? 0) + 1);

    row.consolidatedIssues.forEach((iss) => {
      if (iss.severity === 'error') errors += 1;
      else if (iss.severity === 'warn') warns += 1;
      else infos += 1;
    });
  });

  const duplicateTitles = [...titleMap.entries()]

    .filter(([, c]) => c > 1)

    .map(([title, occurrences]) => ({ title, occurrences }));

  const duplicateDescriptions = [...descMap.entries()]

    .filter(([, c]) => c > 1)

    .map(([descriptionSnippet, occurrences]) => ({ descriptionSnippet, occurrences }));

  return {
    totals: {
      pagesVisited: records.length,

      errors,

      warnings: warns,

      info: infos,
    },

    duplicateTitles,

    duplicateDescriptions,
  };
}

function truncate(value: string, max = 120): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

function renderMarkdown(bundle: SeoCoverageBundle): string {
  const lines: string[] = [];

  lines.push(`# SEO audit coverage`);

  lines.push(`Generated ${bundle.completedAtIso}`);

  lines.push('');

  lines.push(`Seed URLs: ${bundle.seeds.join(', ') || '(none documented)'}`);

  const s = bundle.summary;

  lines.push('');

  lines.push('## Aggregate metrics');

  lines.push('| Metric | Value |');

  lines.push('| --- | :---: |');

  lines.push(`| Pages audited | ${s.totals.pagesVisited} |`);

  lines.push(`| Consolidated findings (error severity) | ${s.totals.errors} |`);

  lines.push(`| Consolidated findings (warn severity) | ${s.totals.warnings} |`);

  lines.push(`| Consolidated findings (info severity) | ${s.totals.info} |`);

  if (s.duplicateTitles.length) {
    lines.push('');

    lines.push('### Duplicate titles');

    s.duplicateTitles.forEach(({ title, occurrences }) =>
      lines.push(`- \`${truncate(title)}\` (${occurrences} occurrences)`),
    );
  }

  if (s.duplicateDescriptions.length) {
    lines.push('');

    lines.push('### Duplicate meta descriptions');

    s.duplicateDescriptions.forEach(({ descriptionSnippet, occurrences }) =>
      lines.push(`- "${truncate(descriptionSnippet, 220)}" (${occurrences} occurrences)`),
    );
  }

  lines.push('');

  lines.push('## Pages');

  bundle.pages.forEach((page) => {
    lines.push(`### ${truncate(page.url, 200)}`);

    lines.push(
      `- HTTP ok: ${page.navigation.ok}${page.navigation.httpStatus ? ` (${page.navigation.httpStatus})` : ''}`,
    );

    lines.push(`- Consolidated findings: ${page.consolidatedIssues.length}`);

    page.consolidatedIssues.slice(0, 12).forEach((issue) => {
      lines.push(
        `- **${issue.severity.toUpperCase()} • ${issue.code}** ${issue.message}${
          issue.detail ? ` — _${truncate(issue.detail, 160)}_` : ''
        }`,
      );
    });

    lines.push('');
  });

  return `${lines.join('\n')}\n`;
}

export function buildSeoCoverageBundle(
  seeds: readonly string[],

  records: SeoPageAuditRecord[],

  policies: {
    metadata: MetadataValidatorPolicy;

    structured: StructuredDataPolicy;
  },

  aiBrief?: Record<string, unknown>,
): SeoCoverageBundle {
  const summary = summarise(records);

  return {
    seeds,

    completedAtIso: new Date().toISOString(),
    policyEcho: {
      metadataPolicyId: policyFingerprint('metadata', policies.metadata),

      structuredPolicyId: policyFingerprint('structured', policies.structured),
    },

    pages: records,

    summary,

    aiBrief,
  };
}

export function writeSeoCoverageArtifacts(
  bundle: SeoCoverageBundle,
  opts?: SeoReporterOptions,
): SeoReporterArtifacts {
  const outRoot = opts?.outDir ?? 'reports/seo';

  const outAbs = path.resolve(process.cwd(), outRoot);

  ensureDir(outAbs);

  const base = `${opts?.baseFileName ?? 'seo-coverage'}-${timestamp()}`;

  const jsonPath = path.join(outAbs, `${base}.json`);

  const markdownPath = path.join(outAbs, `${base}.md`);

  writeJson(jsonPath, bundle);

  writeText(markdownPath, renderMarkdown(bundle));

  return { jsonPath, markdownPath };
}

// AI Generated Code by Deloitte + Cursor (END)
