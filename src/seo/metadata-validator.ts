// AI Generated Code by Deloitte + Cursor (BEGIN)

import type { Page } from '@playwright/test';

/** Shared finding model for SEO / AEM publish checks */
export type SeoSeverity = 'error' | 'warn' | 'info';

export interface SeoIssue {
  severity: SeoSeverity;
  code: string;
  message: string;
  detail?: string;
}

export interface HeadMetadataSlice {
  htmlLang?: string | null;
  documentLang?: string | null;
  title: string | null;
  metaName: Record<string, string>;
  metaProperty: Record<string, string>;
  canonicalHrefs: string[];
  robotsDirectives: string[];
  hreflang: Array<{ hreflang: string; href: string }>;
  headerSitemapHints: string[];
  h1Texts: string[];
  imgs: Array<{ src: string; alt: string | null; decorativeHint: boolean }>;
}

/** Enterprise-oriented defaults tuned for AEM publish surfaces */
export interface MetadataValidatorPolicy {
  titleLength: { min: number; max: number };
  metaDescriptionLength: { min: number; max: number };
  metaKeywordsRecommended: boolean;
  requireCanonicalLink: boolean;
  canonicalMustMatchResolvedUrl: boolean;
  stripQueryForCanonicalCompare: boolean;
  enforceSingleVisibleH1: boolean;
  requireOg: readonly string[];
  requireTwitter: readonly string[];
  requireRobotsMeta: boolean;
  warnIfHtmlLangMissing: boolean;
  verifyHeadSitemapHints: boolean;
  expectedHreflangLocales: string[];
  auditImageAlts: boolean;
}

export const AEM_DEFAULT_METADATA_POLICY: MetadataValidatorPolicy = {
  titleLength: { min: 15, max: 70 },
  metaDescriptionLength: { min: 50, max: 170 },
  metaKeywordsRecommended: false,
  requireCanonicalLink: true,
  canonicalMustMatchResolvedUrl: true,
  stripQueryForCanonicalCompare: true,
  enforceSingleVisibleH1: true,
  requireOg: ['og:title', 'og:description', 'og:url', 'og:image'],
  requireTwitter: ['twitter:card', 'twitter:title'],
  requireRobotsMeta: false,
  warnIfHtmlLangMissing: true,
  verifyHeadSitemapHints: false,
  expectedHreflangLocales: [],
  auditImageAlts: true,
};

export async function extractHeadMetadata(page: Page): Promise<HeadMetadataSlice> {
  return page.evaluate(() => {
    const trim = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const metaName: Record<string, string> = {};
    const metaProperty: Record<string, string> = {};

    document.querySelectorAll('meta[name]').forEach((m) => {
      const key = (m.getAttribute('name') ?? '').toLowerCase();
      const content = trim(m.getAttribute('content'));
      if (key && content) metaName[key] = content;
    });

    document.querySelectorAll('meta[property]').forEach((m) => {
      const key = (m.getAttribute('property') ?? '').trim();
      const content = trim(m.getAttribute('content'));
      if (key && content) metaProperty[key] = content;
    });

    const canonicalHrefs = Array.from(document.querySelectorAll('link[rel="canonical"][href]'))
      .map((l) => trim(l.getAttribute('href')))
      .filter(Boolean) as string[];

    const robotsRaw = metaName.robots ?? '';
    const robotsDirectives = robotsRaw
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);

    const hreflang = Array.from(document.querySelectorAll('link[rel="alternate"][hreflang][href]'))
      .map((l) => ({
        hreflang: (l.getAttribute('hreflang') ?? '').trim(),
        href: trim(l.getAttribute('href')) ?? '',
      }))
      .filter((x) => x.hreflang.length > 0 && x.href.length > 0);

    const hintRaw = Array.from(document.querySelectorAll('link[rel="sitemap"][href]')).map(
      (l) => trim(l.getAttribute('href')) ?? '',
    );
    const headerSitemapHints = hintRaw.filter(Boolean);

    const h1Texts = Array.from(document.querySelectorAll('h1'))
      .map((el) => trim(el.innerText ?? el.textContent ?? ''))
      .filter((t) => t.length > 0);

    const imgs = Array.from(document.querySelectorAll('img'))
      .slice(0, 450)
      .map((img) => {
        const ae = img as HTMLImageElement;
        const decorativeHint =
          ae.getAttribute('aria-hidden') === 'true' || ae.getAttribute('role') === 'presentation';
        const srcRaw = ae.getAttribute('src') ?? ae.src ?? '';
        let srcDisplay = '';
        try {
          srcDisplay = new URL(srcRaw, document.location.href).pathname.slice(0, 240);
        } catch {
          srcDisplay = srcRaw.slice(0, 240);
        }

        const altParsed: string | null = ae.hasAttribute('alt') ? ae.getAttribute('alt') : null;
        return {
          src: srcDisplay || srcRaw.slice(0, 240),
          alt: altParsed,
          decorativeHint,
        };
      });

    const titleEl = document.querySelector('title');
    const htmlLangAttr = document.documentElement?.getAttribute('lang');

    return {
      documentLang: htmlLangAttr,
      htmlLang: htmlLangAttr,
      title: titleEl ? trim(titleEl.innerText ?? titleEl.textContent) : null,
      metaName,
      metaProperty,
      canonicalHrefs,
      robotsDirectives,
      hreflang,
      headerSitemapHints,
      h1Texts,
      imgs,
    };
  });
}

function normalizeUrlForRelCompare(urlStr: string, stripQuery: boolean): string {
  try {
    const u = new URL(urlStr);
    let out = `${u.origin}${u.pathname}`;
    if (!stripQuery && u.search) out += u.search;
    if (out.endsWith('/') && u.pathname !== '/') out = out.slice(0, -1);
    return out.toLowerCase();
  } catch {
    return urlStr;
  }
}

export function auditMetadata(
  slice: HeadMetadataSlice,
  resolvedPageUrl: string,
  policy: MetadataValidatorPolicy,
): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const metaDesc = slice.metaName.description ?? '';
  const keywords = slice.metaName.keywords ?? '';
  const title = slice.title ?? '';

  if (!title) {
    issues.push({
      severity: 'error',
      code: 'title:missing',
      message: 'Document title element is missing or empty.',
    });
  } else if (title.length < policy.titleLength.min || title.length > policy.titleLength.max) {
    issues.push({
      severity: 'warn',
      code: 'title:length',
      message: `Title length ${title.length} is outside AEM guideline ${policy.titleLength.min}-${policy.titleLength.max} characters.`,
      detail: title.slice(0, 200),
    });
  }

  if (!metaDesc) {
    issues.push({
      severity: 'error',
      code: 'meta:description-missing',
      message: 'meta[name="description"] is missing.',
    });
  } else if (
    metaDesc.length < policy.metaDescriptionLength.min ||
    metaDesc.length > policy.metaDescriptionLength.max
  ) {
    issues.push({
      severity: 'warn',
      code: 'meta:description-length',
      message: `Meta description length ${metaDesc.length} is outside guideline ${policy.metaDescriptionLength.min}-${policy.metaDescriptionLength.max}.`,
      detail: metaDesc.slice(0, 220),
    });
  }

  if (policy.metaKeywordsRecommended && !keywords) {
    issues.push({
      severity: 'info',
      code: 'meta:keywords-absent',
      message: 'meta[name="keywords"] is absent.',
    });
  }

  if (policy.requireCanonicalLink && slice.canonicalHrefs.length === 0) {
    issues.push({
      severity: 'error',
      code: 'canonical:missing',
      message: 'link[rel="canonical"] is missing.',
    });
  } else if (slice.canonicalHrefs.length > 1) {
    issues.push({
      severity: 'warn',
      code: 'canonical:duplicate',
      message: 'Multiple canonical link elements detected.',
      detail: slice.canonicalHrefs.join(', ').slice(0, 300),
    });
  }

  if (!slice.metaName.robots && policy.requireRobotsMeta) {
    issues.push({
      severity: 'warn',
      code: 'robots:meta-missing',
      message: 'meta[name="robots"] is missing on this variant.',
    });
  }

  slice.robotsDirectives.forEach((d) => {
    if (d === 'noindex' || d === 'nofollow')
      issues.push({
        severity: 'info',
        code: `robots:${d}`,
        message: `Robots directive includes "${d}" — confirm intended discovery behaviour.`,
      });
  });

  const firstCanon = slice.canonicalHrefs[0];
  if (
    policy.canonicalMustMatchResolvedUrl &&
    firstCanon &&
    normalizeUrlForRelCompare(resolvedPageUrl, policy.stripQueryForCanonicalCompare) &&
    normalizeUrlForRelCompare(firstCanon, policy.stripQueryForCanonicalCompare) !==
      normalizeUrlForRelCompare(resolvedPageUrl, policy.stripQueryForCanonicalCompare)
  ) {
    issues.push({
      severity: 'warn',
      code: 'canonical:mismatch',
      message: 'Canonical URL does not match resolved page URL (after normalization).',
      detail: `resolved=${resolvedPageUrl} canonical=${firstCanon}`,
    });
  }

  policy.requireOg.forEach((og) => {
    if (!(og in slice.metaProperty))
      issues.push({
        severity: 'warn',
        code: `open-graph:missing:${og}`,
        message: `Open Graph property ${og} is missing.`,
      });
  });

  policy.requireTwitter.forEach((tw) => {
    const key = tw.toLowerCase();
    const nameHit = slice.metaName[key]?.length;
    if (!nameHit) {
      issues.push({
        severity: 'warn',
        code: `twitter:missing:${key}`,
        message: `Twitter meta name="${tw}" content is missing.`,
      });
    }
  });

  const lang = slice.htmlLang ?? slice.documentLang;
  if (policy.warnIfHtmlLangMissing && !lang) {
    issues.push({
      severity: 'warn',
      code: 'intl:lang-missing',
      message:
        'html[lang] attribute is missing — required for multilingual / accessibility-aligned publisher SEO programmes.',
    });
  }

  const nonemptyH1 = slice.h1Texts.filter((x) => x.length > 0);
  if (policy.enforceSingleVisibleH1 && nonemptyH1.length === 0) {
    issues.push({
      severity: 'error',
      code: 'heading:h1-missing',
      message: 'No visible H1 found.',
    });
  }

  if (policy.enforceSingleVisibleH1 && nonemptyH1.length > 1) {
    issues.push({
      severity: 'error',
      code: 'heading:h1-multiple',
      message: `Multiple visible H1 elements (${nonemptyH1.length}) — AEM authoring standards expect one primary H1.`,
      detail: nonemptyH1.map((x) => x.slice(0, 140)).join(' | '),
    });
    const seen = new Set<string>();
    let duplicateCopy = false;
    for (const h of nonemptyH1) {
      const canon = h.toLowerCase();
      if (seen.has(canon)) duplicateCopy = true;
      seen.add(canon);
    }
    if (duplicateCopy) {
      issues.push({
        severity: 'warn',
        code: 'heading:h1-duplicate-copy',
        message: 'Duplicate identical H1 text detected across headings.',
      });
    }
  }

  if (policy.expectedHreflangLocales.length) {
    for (const loc of policy.expectedHreflangLocales) {
      const wants = loc.toLowerCase();
      const hit = slice.hreflang.some((h) => {
        const v = h.hreflang.toLowerCase();
        return v === wants || v.startsWith(`${wants}-`);
      });
      if (!hit)
        issues.push({
          severity: 'warn',
          code: 'hreflang:missing-locale',
          message: `Expected hreflang entry for locale "${loc}" was not detected.`,
        });
    }
  }

  if (policy.verifyHeadSitemapHints && slice.headerSitemapHints.length === 0) {
    issues.push({
      severity: 'info',
      code: 'sitemap:head-link-missing',
      message: 'No link[rel="sitemap"] found in document head.',
    });
  }

  if (policy.auditImageAlts) {
    slice.imgs.forEach((img, idx) => {
      if (img.src.includes('analytics') || img.src.includes('/1x1')) return;
      if (img.alt === null) {
        issues.push({
          severity: 'warn',
          code: `image:missing-alt:${idx}`,
          message: 'Image without alt attribute detected.',
          detail: img.src.slice(0, 260),
        });
      } else if (img.alt === '' && !img.decorativeHint) {
        issues.push({
          severity: 'info',
          code: `image:decorative-alt-blank:${idx}`,
          message:
            'Image has blank alt — confirm intentional decorative semantics (aria-hidden / role=presentation preferred).',
          detail: img.src.slice(0, 260),
        });
      }
    });
  }

  return issues;
}

export async function validatePageMetadata(
  page: Page,
  policy: MetadataValidatorPolicy = AEM_DEFAULT_METADATA_POLICY,
): Promise<{ slice: HeadMetadataSlice; issues: SeoIssue[] }> {
  const slice = await extractHeadMetadata(page);
  let resolved = '';
  try {
    resolved = page.url();
  } catch {
    resolved = '';
  }
  const issues = auditMetadata(slice, resolved, policy);
  return { slice, issues };
}

// AI Generated Code by Deloitte + Cursor (END)
