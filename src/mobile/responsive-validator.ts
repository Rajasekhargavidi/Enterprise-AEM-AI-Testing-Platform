// AI Generated Code by Deloitte + Cursor (BEGIN)

import { createLogger, type Logger } from '@utils/logger';

import type { Locator, Page } from '@playwright/test';

export interface ViewportMetaAssessment {
  exists: boolean;
  content: string | null;
  /** Loose check: width=device-width present. */
  appearsResponsive: boolean;
}

export interface ResponsiveLayoutAssessment {
  viewportWidth: number;
  viewportHeight: number;
  documentScrollWidth: number;
  horizontalOverflowPx: number;
  /** True when overflow is likely user-visible (scrollbar / clipped content). */
  hasHorizontalOverflow: boolean;
  bodyScrollWidth: number;
  bodyClientWidth: number;
}

export interface TouchTargetSample {
  selector: string;
  width: number;
  height: number;
  /** Recommended min for WCAG 2.5.5 (≈44 CSS px). */
  belowRecommended: boolean;
}

export interface ResponsiveValidationReport {
  url: string;
  viewportMeta: ViewportMetaAssessment;
  layout: ResponsiveLayoutAssessment;
  touchTargetSamples: TouchTargetSample[];
  touchTargetsBelowRecommendedCount: number;
  issues: string[];
  passed: boolean;
}

export interface ResponsiveValidatorOptions {
  logger?: Logger;
  /** Minimum dimension (CSS px) treated as an adequate touch target. Default 44. */
  minTouchTargetPx?: number;
  /** Cap how many actionable nodes are measured. Default 35. */
  maxTouchTargetSamples?: number;
}

/**
 * Viewport / overflow / viewport-meta heuristics for mobile-emulated pages.
 */
export class ResponsiveValidator {
  private readonly log: Logger;
  private readonly minTouch: number;
  private readonly maxSamples: number;

  constructor(opts: ResponsiveValidatorOptions = {}) {
    this.log = opts.logger ?? createLogger({ module: 'ResponsiveValidator' });
    this.minTouch = opts.minTouchTargetPx ?? 44;
    this.maxSamples = opts.maxTouchTargetSamples ?? 35;
  }

  async validate(page: Page): Promise<ResponsiveValidationReport> {
    const url = page.url();
    this.log.info('Responsive validation', { url });

    const viewportMeta = await this.readViewportMeta(page);
    const layout = await this.measureLayout(page);
    const touchSamples = await this.sampleTouchTargets(page);

    const issues: string[] = [];
    if (!viewportMeta.exists) {
      issues.push('Missing <meta name="viewport"> — mobile rendering may not scale correctly.');
    } else if (!viewportMeta.appearsResponsive) {
      issues.push(
        `Viewport meta content "${viewportMeta.content ?? ''}" may not include width=device-width.`,
      );
    }

    if (layout.hasHorizontalOverflow) {
      issues.push(
        `Horizontal overflow (~${layout.horizontalOverflowPx}px) — content wider than viewport.`,
      );
    }

    const below = touchSamples.filter((s) => s.belowRecommended);
    const belowCount = below.length;
    if (belowCount > 0) {
      issues.push(`${belowCount} sampled controls under ${this.minTouch}px min touch dimension.`);
    }

    const passed = issues.length === 0;

    return {
      url,
      viewportMeta,
      layout,
      touchTargetSamples: touchSamples,
      touchTargetsBelowRecommendedCount: belowCount,
      issues,
      passed,
    };
  }

  private async readViewportMeta(page: Page): Promise<ViewportMetaAssessment> {
    const meta = page.locator('meta[name="viewport"]').first();
    const exists = (await meta.count()) > 0;
    const content = exists ? await meta.getAttribute('content') : null;
    const appearsResponsive = Boolean(
      content && /width\s*=\s*device-width/i.test(content) === true,
    );
    return { exists, content, appearsResponsive };
  }

  private async measureLayout(page: Page): Promise<ResponsiveLayoutAssessment> {
    const vpSize = page.viewportSize();
    const inner = await page.evaluate(() => ({
      innerW: window.innerWidth,
      innerH: window.innerHeight,
    }));

    const viewportWidth = vpSize?.width ?? inner.innerW;
    const viewportHeight = vpSize?.height ?? inner.innerH;

    const dims = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const sw = Math.max(doc.scrollWidth, body?.scrollWidth ?? 0);
      const cw = Math.min(doc.clientWidth, body?.clientWidth ?? doc.clientWidth);
      const bw = body?.scrollWidth ?? 0;
      const bcw = body?.clientWidth ?? 0;
      return { sw, cw, bw, bcw };
    });

    const horizontalOverflowPx = Math.max(0, dims.sw - dims.cw);
    const hasHorizontalOverflow = horizontalOverflowPx > 8;

    return {
      viewportWidth,
      viewportHeight,
      documentScrollWidth: dims.sw,
      horizontalOverflowPx,
      hasHorizontalOverflow,
      bodyScrollWidth: dims.bw,
      bodyClientWidth: dims.bcw,
    };
  }

  private async sampleTouchTargets(page: Page): Promise<TouchTargetSample[]> {
    const locator: Locator = page.locator(
      'button, a[href], [role="button"], input[type="button"], input[type="submit"]',
    );
    const count = await locator.count();
    const limit = Math.min(count, this.maxSamples);
    const samples: TouchTargetSample[] = [];

    for (let i = 0; i < limit; i++) {
      const el = locator.nth(i);
      const box = await el.boundingBox().catch(() => null);
      if (!box) continue;
      const width = Math.round(box.width);
      const height = Math.round(box.height);
      const belowRecommended = width < this.minTouch || height < this.minTouch;
      let selector = `nth=${i}`;
      try {
        const tid = await el.getAttribute('data-testid');
        if (tid) selector = `[data-testid="${tid}"]`;
      } catch {
        /* ignore */
      }
      samples.push({ selector, width, height, belowRecommended });
    }

    return samples;
  }
}

// AI Generated Code by Deloitte + Cursor (END)
