// AI Generated Code by Deloitte + Cursor (BEGIN)

import fs from 'node:fs/promises';
import path from 'node:path';

import { config } from '@config/index';
import { ensureDir, slugify } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import { FigmaApiClient, normalizeFigmaNodeId, parseFigmaUrl } from './figma-api-client';
import {
  type ScreenshotCompareOptions,
  type PixelComparisonResult,
  ScreenshotComparator,
} from './screenshot-comparator';
import {
  VisualReporter,
  type FontCheckPayload,
  type LayoutCheckPayload,
  type VisualReporterOptions,
  type VisualCasePayload,
  type VisualSuiteReportPayload,
} from './visual-reporter';

import type { Page, ViewportSize } from '@playwright/test';

/** Re-declare for ergonomics inside this module. */
export type ResponsiveCompareSpec = {
  name: string;
  width: number;
  height: number;
  figmaNodeId: string;
};

export interface FigmaAgentOptions {
  figma?: FigmaApiClient;
  logger?: Logger;
}

export interface TypographyMapping {
  selector: string;
  figmaTextNodeId: string;
}

export interface CompareNodeOptions {
  fileKey: string;
  figmaNodeId: string;
  caseName?: string;
  fullPage?: boolean;
  omitBackground?: boolean;
  compareOpts?: ScreenshotCompareOptions;
  /** Fraction of pixels allowed to differ (0–1). Default 0.02. */
  maxMismatchRatio?: number;
  /** Save diff PNG under `reports/visual/diffs`. Default true. */
  saveDiff?: boolean;
}

export interface LayoutInspectOptions {
  fileKey: string;
  figmaFrameNodeId: string;
  selector: string;
  tolerancePx?: number;
}

/**
 * Connects Playwright captures with Figma exports and structured diff heuristics
 * (pixels, layout metadata, typography).
 */
export class FigmaAgent {
  private readonly client: FigmaApiClient;

  private readonly log: Logger;

  constructor(
    private readonly page: Page,
    opts: FigmaAgentOptions = {},
  ) {
    this.client = opts.figma ?? new FigmaApiClient();
    this.log = opts.logger ?? createLogger({ module: 'FigmaAgent' });
  }

  /** Capture a PNG buffer from the current page (optionally full page). */
  async capturePlaywrightPng(
    options: {
      fullPage?: boolean;
      omitBackground?: boolean;
      clip?: { x: number; y: number; width: number; height: number };
    } = {},
  ): Promise<Buffer> {
    return this.page.screenshot({
      type: 'png',
      fullPage: options.fullPage ?? false,
      omitBackground: options.omitBackground ?? false,
      clip: options.clip,
    });
  }

  /**
   * Compare a Figma frame/component export with a Playwright screenshot.
   *
   * Viewport should match the design surface (or enable scaling in {@link ScreenshotCompareOptions}).
   */
  async compareNodeToScreenshot(opts: CompareNodeOptions): Promise<VisualCasePayload> {
    const name = opts.caseName ?? `figma-${opts.figmaNodeId}`;
    const failures: string[] = [];
    const maxRatio = opts.maxMismatchRatio ?? 0.02;

    const figmaPng = await this.client.renderNodesToPng(opts.fileKey, [opts.figmaNodeId], 2);
    const reference = figmaPng.get(normalizeFigmaNodeId(opts.figmaNodeId));
    if (!reference) {
      failures.push('Figma export missing for node — check id or file permissions.');
      return { name, failures, passed: false };
    }

    const actual = await this.capturePlaywrightPng({
      fullPage: opts.fullPage ?? false,
      omitBackground: opts.omitBackground ?? false,
    });

    const compareOpts: ScreenshotCompareOptions = {
      threshold: opts.compareOpts?.threshold ?? config.visual.threshold,
      scaleReferenceToActual: opts.compareOpts?.scaleReferenceToActual ?? true,
      scaleActualToReference: opts.compareOpts?.scaleActualToReference ?? false,
      includeDiffImage: opts.compareOpts?.includeDiffImage ?? true,
      alpha: opts.compareOpts?.alpha ?? 0.1,
      ...opts.compareOpts,
    };

    let pixel: PixelComparisonResult;
    try {
      pixel = ScreenshotComparator.comparePng(actual, reference, compareOpts);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      failures.push(`Pixel comparison failed: ${msg}`);
      return { name, failures, passed: false };
    }

    if (opts.saveDiff !== false && pixel.diffPng) {
      const dir = path.resolve(process.cwd(), 'reports/visual/diffs');
      ensureDir(dir);
      const fp = path.join(dir, `${slugify(name)}-${Date.now()}.png`);
      await fs.writeFile(fp, pixel.diffPng);
      this.log.debug('Wrote visual diff artefact', { path: fp });
    }

    /** Heuristic thresholds for structural regressions surfaced alongside raw pixel ratio */
    const layoutShiftElevated =
      pixel.layoutShiftScore >= 0.35 && pixel.mismatchRatio > maxRatio / 3;
    if (layoutShiftElevated)
      failures.push(
        `Possible layout shift: diff mass offset (score ${pixel.layoutShiftScore.toFixed(2)}). Compare with baseline design.`,
      );
    if (pixel.spacingAnomalyScore >= 0.55 && pixel.mismatchRatio > maxRatio / 2)
      failures.push(
        `Spacing bands differ from reference (score ${pixel.spacingAnomalyScore.toFixed(2)}) — verify padding / gaps.`,
      );
    if (pixel.alignmentAnomalyScore >= 0.6 && pixel.mismatchRatio > maxRatio / 2)
      failures.push(
        `Alignment rows differ (score ${pixel.alignmentAnomalyScore.toFixed(2)}) — check vertical rhythm / baselines.`,
      );

    if (pixel.mismatchRatio > maxRatio) {
      failures.push(
        `Pixel mismatch ${(pixel.mismatchRatio * 100).toFixed(2)}% exceeds ${(maxRatio * 100).toFixed(2)}% budget.`,
      );
    }

    return {
      name,
      pixel,
      failures,
      passed: failures.length === 0,
    };
  }

  /** Run {@link compareNodeToScreenshot} across breakpoints (separate Figma nodes per width if needed). */
  async compareResponsiveDesign(input: {
    fileKey: string;
    breakpoints: readonly ResponsiveCompareSpec[];
    fullPage?: boolean;
    compareOpts?: ScreenshotCompareOptions;
    maxMismatchRatio?: number;
  }): Promise<VisualSuiteReportPayload> {
    const cases: VisualCasePayload[] = [];

    for (const bp of input.breakpoints) {
      const viewport: ViewportSize = { width: bp.width, height: bp.height };
      await this.page.setViewportSize(viewport);
      await this.page.waitForLoadState('domcontentloaded').catch(() => undefined);

      const result = await this.compareNodeToScreenshot({
        fileKey: input.fileKey,
        figmaNodeId: bp.figmaNodeId,
        caseName: bp.name,
        fullPage: input.fullPage,
        compareOpts: input.compareOpts,
        maxMismatchRatio: input.maxMismatchRatio,
      });
      cases.push({ ...result, viewport });
    }

    return {
      meta: {
        generatedAt: new Date().toISOString(),
        pageUrl: this.page.url(),
        figmaFileKey: input.fileKey,
      },
      cases,
    };
  }

  /** Cross-check explicit DOM nodes against Figma TEXT styles (family / size / weight). */
  async validateTypographyAgainstFigma(input: {
    fileKey: string;
    mappings: readonly TypographyMapping[];
    fontSizeTolerancePx?: number;
  }): Promise<{ ok: boolean; payload: FontCheckPayload }> {
    const file = await this.client.getFile(input.fileKey);
    const tol = input.fontSizeTolerancePx ?? 1;
    const mismatches: FontCheckPayload['mismatches'] = [];

    for (const m of input.mappings) {
      const node = FigmaApiClient.findNodeById(file.document, m.figmaTextNodeId);
      if (!node || node.type !== 'TEXT') {
        mismatches.push({
          selector: m.selector,
          figmaNodeId: m.figmaTextNodeId,
          issue: 'Figma node missing or not TEXT',
        });
        continue;
      }

      const loc = this.page.locator(m.selector).first();
      if ((await loc.count()) === 0) {
        mismatches.push({
          selector: m.selector,
          figmaNodeId: m.figmaTextNodeId,
          issue: 'No matching DOM nodes',
        });
        continue;
      }

      const probe = await loc.evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
          fontFamily: cs.fontFamily ?? '',
          fontSize: cs.fontSize ?? '',
          fontWeight: cs.fontWeight ?? '',
        };
      });

      const expectedFamily = (node.style?.fontFamily ?? '')
        .split(',')[0]
        ?.trim()
        .toLowerCase()
        .replace(/^["']|["']$/g, '');
      const actualFamilies = probe.fontFamily.split(',').map((s) =>
        s
          .trim()
          .toLowerCase()
          .replace(/^["']|["']$/g, ''),
      );

      if (
        expectedFamily &&
        !actualFamilies.some((af) => af.includes(expectedFamily) || expectedFamily.includes(af))
      ) {
        mismatches.push({
          selector: m.selector,
          figmaNodeId: m.figmaTextNodeId,
          issue: `Font family drift — Figma '${node.style?.fontFamily}' vs DOM '${probe.fontFamily}'`,
        });
      }

      const figSize = node.style?.fontSize;
      if (figSize !== undefined) {
        const domPx = parseFloat(probe.fontSize);
        if (Number.isFinite(domPx) && Math.abs(domPx - figSize) > tol) {
          mismatches.push({
            selector: m.selector,
            figmaNodeId: m.figmaTextNodeId,
            issue: `Font size drift — Figma ${figSize}px vs DOM ${probe.fontSize}`,
          });
        }
      }

      const figWeight = node.style?.fontWeight;
      if (figWeight !== undefined && figWeight !== null) {
        const domWeight = probe.fontWeight;
        const normalizedDom =
          domWeight === 'normal'
            ? 400
            : domWeight === 'bold'
              ? 700
              : Number.parseInt(domWeight, 10);
        const figResolved =
          typeof figWeight === 'number'
            ? figWeight
            : Number.parseInt(String(figWeight).replace(/\D+/g, ''), 10);

        const domResolved = Number.isFinite(normalizedDom) ? normalizedDom : undefined;
        const figResolvedNum = Number.isFinite(figResolved) ? figResolved : undefined;

        if (
          domResolved !== undefined &&
          figResolvedNum !== undefined &&
          Math.abs(domResolved - figResolvedNum) > 0
        ) {
          mismatches.push({
            selector: m.selector,
            figmaNodeId: m.figmaTextNodeId,
            issue: `Font weight drift — Figma ${figWeight} vs DOM ${domWeight}`,
          });
        }
      }
    }

    const payload: FontCheckPayload = { ok: mismatches.length === 0, mismatches };
    return { ok: payload.ok, payload };
  }

  /** Compare flex/auto-layout metrics (item spacing, padding) between Figma FRAME and DOM root. */
  async validateLayoutMetricsAgainstFigma(opts: LayoutInspectOptions): Promise<LayoutCheckPayload> {
    const issues: string[] = [];
    const file = await this.client.getFile(opts.fileKey);
    const frame = FigmaApiClient.findNodeById(file.document, opts.figmaFrameNodeId);
    if (!frame) {
      return { ok: false, issues: ['Figma frame node not found'] };
    }

    const tolerance = opts.tolerancePx ?? 2;
    const loc = this.page.locator(opts.selector).first();
    if ((await loc.count()) === 0) {
      return { ok: false, issues: ['DOM selector matched no elements'] };
    }

    const dom = await loc.evaluate((el) => {
      const cs = getComputedStyle(el);
      const parseGap = (v: string): number => {
        const m = /^([^%]+)px/.exec(v);
        return m ? parseFloat(m[1]!) : 0;
      };
      return {
        display: cs.display,
        gap: parseGap(cs.gap || '0px'),
        rowGap: parseGap(cs.rowGap || '0px'),
        columnGap: parseGap(cs.columnGap || '0px'),
        paddingTop: parseFloat(cs.paddingTop) || 0,
        paddingRight: parseFloat(cs.paddingRight) || 0,
        paddingBottom: parseFloat(cs.paddingBottom) || 0,
        paddingLeft: parseFloat(cs.paddingLeft) || 0,
        alignItems: cs.alignItems,
        justifyContent: cs.justifyContent,
      };
    });

    const figItemSpacing = frame.itemSpacing ?? 0;
    const effectiveDomGap = dom.gap || Math.max(dom.rowGap, dom.columnGap);

    if (
      frame.layoutMode &&
      frame.layoutMode !== 'NONE' &&
      frame.children &&
      frame.children.length > 1
    ) {
      if (figItemSpacing > 0 && effectiveDomGap === 0) {
        issues.push(
          `Figma auto-layout itemSpacing=${figItemSpacing}px but DOM reports gap≈0 — possible spacing regression.`,
        );
      } else if (Math.abs(effectiveDomGap - figItemSpacing) > tolerance && figItemSpacing > 0) {
        issues.push(
          `Gap drift: Figma itemSpacing ${figItemSpacing}px vs DOM gap ~${effectiveDomGap}px (±${tolerance}px tolerance).`,
        );
      }
    }

    const pt = frame.paddingTop ?? 0;
    const pr = frame.paddingRight ?? 0;
    const pb = frame.paddingBottom ?? 0;
    const pl = frame.paddingLeft ?? 0;

    if (
      Math.abs(dom.paddingTop - pt) > tolerance ||
      Math.abs(dom.paddingRight - pr) > tolerance ||
      Math.abs(dom.paddingBottom - pb) > tolerance ||
      Math.abs(dom.paddingLeft - pl) > tolerance
    ) {
      issues.push(
        `Padding drift — Figma T/R/B/L ${pt}/${pr}/${pb}/${pl}px vs DOM ${dom.paddingTop}/${dom.paddingRight}/${dom.paddingBottom}/${dom.paddingLeft}px.`,
      );
    }

    /** Axis alignment keywords (loose) */
    if (frame.primaryAxisAlignItems && /SPACE|MIN|MAX|CENTER/.test(frame.primaryAxisAlignItems)) {
      const jc = dom.justifyContent || '';
      if (!jc && frame.primaryAxisAlignItems.includes('SPACE')) {
        issues.push('Figma uses distributed alignment but DOM justify-content appears unset.');
      }
    }

    return {
      ok: issues.length === 0,
      issues,
      figmaItemSpacing: figItemSpacing || undefined,
      domGapPX: effectiveDomGap || undefined,
    };
  }

  /** Convenience: parse clipboard-style Figma URL + run single-node comparison after optional navigation. */
  async compareFromDesignUrl(
    figmaUrl: string,
    overrides: Partial<CompareNodeOptions> = {},
  ): Promise<VisualCasePayload> {
    const { fileKey, nodeId } = parseFigmaUrl(figmaUrl);
    if (!fileKey || !nodeId) throw new Error('Could not derive fileKey / node-id from URL');
    return this.compareNodeToScreenshot({
      fileKey,
      figmaNodeId: nodeId,
      ...overrides,
    });
  }

  /** End-to-end: responsive pixel suite + optional typography + optional layout probes. */
  async runExtendedVisualSuite(opts: {
    fileKey: string;
    breakpoints: readonly ResponsiveCompareSpec[];
    typography?: { mappings: readonly TypographyMapping[] };
    layout?: LayoutInspectOptions;
    writeReport?: VisualReporterOptions;
  }): Promise<
    VisualSuiteReportPayload & { typography?: FontCheckPayload; layout?: LayoutCheckPayload }
  > {
    let suite = await this.compareResponsiveDesign({
      fileKey: opts.fileKey,
      breakpoints: opts.breakpoints,
    });

    let typo: FontCheckPayload | undefined;
    if (opts.typography?.mappings?.length) {
      const { payload } = await this.validateTypographyAgainstFigma({
        fileKey: opts.fileKey,
        mappings: opts.typography.mappings,
      });
      typo = payload;
      const issueCase: VisualCasePayload = {
        name: 'Typography vs Figma',
        typography: payload,
        failures: payload.ok ? [] : [`${payload.mismatches.length} font mismatch(es)`],
        passed: payload.ok,
      };
      suite = { ...suite, cases: [...suite.cases, issueCase] };
    }

    let layoutPayload: LayoutCheckPayload | undefined;
    if (opts.layout) {
      layoutPayload = await this.validateLayoutMetricsAgainstFigma(opts.layout);
      const layoutCase: VisualCasePayload = {
        name: 'Layout spacing vs Figma',
        layout: layoutPayload,
        failures: layoutPayload.ok ? [] : layoutPayload.issues,
        passed: layoutPayload.ok,
      };
      suite = { ...suite, cases: [...suite.cases, layoutCase] };
    }

    if (opts.writeReport) {
      VisualReporter.writeBundle(suite, opts.writeReport);
    }

    return { ...suite, typography: typo, layout: layoutPayload };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
