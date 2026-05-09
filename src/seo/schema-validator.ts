// AI Generated Code by Deloitte + Cursor (BEGIN)

import type { SeoIssue } from './metadata-validator';
import type { Page } from '@playwright/test';

export interface JsonLdSnippet {
  ordinal: number;
  rawSnippet: string;
  parsed?: unknown;
  parseError?: string;
}

export interface StructuredDataPolicy {
  /** When true, warn when no JSON-LD script tags exist */
  jsonLdRecommended: boolean;

  /** Require schema.org linkage via @context or string literals referencing schema.org */
  requireSchemaOrgContext: boolean;

  /** Signals that imply typical AEM marketing payloads (WebPage / Organization …) */

  indicativeTypeHints: readonly string[];
}

/** Common AEM / enterprise baseline */
export const AEM_DEFAULT_STRUCTURED_DATA_POLICY: StructuredDataPolicy = {
  jsonLdRecommended: true,

  requireSchemaOrgContext: true,

  indicativeTypeHints: ['webpage', 'website', 'organization', 'breadcrumb', 'article', 'faqpage'],
};

function snippetHasSchemaContext(payload: unknown): boolean {
  let hit = false;

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object' || hit) return;

    const rec = node as Record<string, unknown>;

    const ctx = rec['@context'];

    if (typeof ctx === 'string' && ctx.includes('schema.org')) hit = true;

    if (Array.isArray(ctx) && ctx.some((c) => typeof c === 'string' && c.includes('schema.org')))
      hit = true;

    if (typeof ctx === 'object' && ctx)
      Object.values(ctx).forEach(
        (v) => typeof v === 'string' && v.includes('schema.org') && (hit = true),
      );

    if (Array.isArray(rec['@graph'])) rec['@graph'].forEach(visit);
  };

  visit(payload);

  return hit;
}

function enumerateTypes(payload: unknown): string[] {
  const types = new Set<string>();

  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return;

    const rec = node as Record<string, unknown>;

    const raw = rec['@type'];

    if (typeof raw === 'string') types.add(raw.toLowerCase());
    else if (Array.isArray(raw))
      raw.forEach((x) => typeof x === 'string' && types.add(x.toLowerCase()));

    if (Array.isArray(rec['@graph'])) rec['@graph'].forEach(visit);
  };

  visit(payload);

  return [...types];
}

export function auditStructuredData(
  snippets: JsonLdSnippet[],

  policy: StructuredDataPolicy,
): SeoIssue[] {
  const issues: SeoIssue[] = [];

  if (!snippets.length && policy.jsonLdRecommended) {
    issues.push({
      severity: 'warn',

      code: 'structured-data:json-ld-absent',

      message:
        'No application/ld+json blocks found — enterprise AEM experiences typically ship JSON-LD for rich results eligibility.',
    });

    return issues;
  }

  snippets.forEach((snip) => {
    if (snip.parseError) {
      issues.push({
        severity: 'error',

        code: `structured-data:json-ld-parse:${snip.ordinal}`,

        message: 'JSON-LD block failed JSON.parse.',

        detail: snip.parseError.slice(0, 260),
      });

      return;
    }

    const payload = snip.parsed;

    if (policy.requireSchemaOrgContext && !snippetHasSchemaContext(payload)) {
      issues.push({
        severity: 'warn',

        code: `structured-data:context:${snip.ordinal}`,

        message: 'JSON-LD block lacks an explicit schema.org-style @context declaration.',
      });
    }

    const typesEnum = enumerateTypes(payload);

    if (!typesEnum.length) {
      issues.push({
        severity: 'warn',

        code: `structured-data:type-missing:${snip.ordinal}`,

        message: 'JSON-LD block has no recognizable @type declarations.',
      });

      return;
    }

    const hasIndicative = policy.indicativeTypeHints.some((hint) =>
      typesEnum.some((t) => t.includes(hint.toLowerCase())),
    );

    if (!hasIndicative)
      issues.push({
        severity: 'info',

        code: `structured-data:type-review:${snip.ordinal}`,

        message: `JSON-LD types (${typesEnum.slice(0, 5).join(', ')}) do not overlap common AEM marketing hints — verify coverage.`,

        detail: typesEnum.slice(0, 12).join('|'),
      });
  });

  return issues;
}

export async function extractJsonLdSnippets(page: Page): Promise<JsonLdSnippet[]> {
  const blocks = page.locator('script[type="application/ld+json"]');

  const count = await blocks.count();

  /** Cap JSON-LD reads to guard against authoring mistakes creating huge payloads */

  const ceiling = Math.min(count, 32);

  const rawBlocks: string[] = [];

  for (let ordinal = 0; ordinal < ceiling; ordinal += 1) {
    const trimmed = ((await blocks.nth(ordinal).textContent()) ?? '').trim();

    if (trimmed.length) rawBlocks.push(trimmed);
  }

  return rawBlocks.map((raw, ordinal) => {
    try {
      return { ordinal, rawSnippet: raw, parsed: JSON.parse(raw) as unknown };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);

      return {
        ordinal,

        rawSnippet: raw,

        parseError: detail,
      };
    }
  });
}

export async function validatePageStructuredSchemas(
  page: Page,

  policy: StructuredDataPolicy = AEM_DEFAULT_STRUCTURED_DATA_POLICY,
): Promise<{ snippets: JsonLdSnippet[]; issues: SeoIssue[] }> {
  const snippets = await extractJsonLdSnippets(page);

  return { snippets, issues: auditStructuredData(snippets, policy) };
}

// AI Generated Code by Deloitte + Cursor (END)
