// AI Generated Code by Deloitte + Cursor (BEGIN)

import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'screenshot-comparator' });

export interface ScreenshotCompareOptions {
  /** Pixel distance threshold for pixelmatch (0–1). Default 0.12. */
  threshold?: number;
  /** When true, scale the reference (Figma) image to match actual dimensions when they differ. */
  scaleReferenceToActual?: boolean;
  /** When true, scale actual to reference size instead. */
  scaleActualToReference?: boolean;
  /** Include diff PNG in result. Default true. */
  includeDiffImage?: boolean;
  /** Alpha channel diff weighting in pixelmatch. */
  alpha?: number;
}

export interface DiffRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  mismatchPixels: number;
}

export interface PixelComparisonResult {
  width: number;
  height: number;
  mismatchPixels: number;
  mismatchRatio: number;
  /** 0 = no issue, 1 = strong hint of global vertical/horizontal translation of content. */
  layoutShiftScore: number;
  /** Heuristic 0–1 from edge / band analysis (padding / gap drift). */
  spacingAnomalyScore: number;
  /** Heuristic 0–1 from horizontal band diff concentration (alignment). */
  alignmentAnomalyScore: number;
  /** Raster diff for reporting (optional). */
  diffPng?: Buffer;
  /** Clustered bounding boxes of meaningful diffs. */
  regions: DiffRegion[];
  /** True when original buffers had different dimensions before normalization. */
  dimensionsWereNormalized: boolean;
}

function readPng(buf: Buffer): PNG {
  return PNG.sync.read(buf);
}

function writePng(png: PNG): Buffer {
  return PNG.sync.write(png);
}

/** Nearest-neighbour resize (RGB only; alpha 255). */
export function scalePng(source: PNG, targetW: number, targetH: number): PNG {
  const target = new PNG({ width: targetW, height: targetH });
  for (let y = 0; y < targetH; y += 1) {
    const sy = Math.min(source.height - 1, Math.floor((y / targetH) * source.height));
    for (let x = 0; x < targetW; x += 1) {
      const sx = Math.min(source.width - 1, Math.floor((x / targetW) * source.width));
      const srcIdx = (source.width * sy + sx) << 2;
      const dstIdx = (targetW * y + x) << 2;
      target.data[dstIdx] = source.data[srcIdx]!;
      target.data[dstIdx + 1] = source.data[srcIdx + 1]!;
      target.data[dstIdx + 2] = source.data[srcIdx + 2]!;
      target.data[dstIdx + 3] = 255;
    }
  }
  return target;
}

function projectAxis(
  diffBinary: Uint8Array,
  w: number,
  h: number,
): { row: number[]; col: number[] } {
  const row = new Array(h).fill(0);
  const col = new Array(w).fill(0);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (diffBinary[y * w + x]! > 0) {
        row[y] = (row[y] ?? 0) + 1;
        col[x] = (col[x] ?? 0) + 1;
      }
    }
  }
  return { row, col };
}

function bandScore(projection: number[]): number {
  if (!projection.length) return 0;
  const max = Math.max(...projection, 1);
  const mean = projection.reduce((a, b) => a + b, 0) / projection.length;
  const variance =
    projection.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / projection.length;
  /** High variance in diff projection → structured bands (spacing / alignment shifts). */
  return Math.min(1, Math.sqrt(variance) / (max * 0.35 + 1));
}

function layoutShiftFromDiff(
  diffBinary: Uint8Array,
  w: number,
  h: number,
  mismatchRatio: number,
): number {
  if (mismatchRatio < 0.002) return 0;
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (diffBinary[y * w + x]! > 0) {
        sumX += x;
        sumY += y;
        count += 1;
      }
    }
  }
  if (!count) return 0;
  const cx = sumX / count;
  const cy = sumY / count;
  const offset = Math.abs(cx - w / 2) / (w / 2) + Math.abs(cy - h / 2) / (h / 2);
  /** Large global offset of diff mass often indicates translated layout. */
  return Math.min(1, offset * mismatchRatio * 4);
}

function clusterDiffRegions(diffBinary: Uint8Array, w: number, h: number): DiffRegion[] {
  const visited = new Uint8Array(w * h);
  const regions: DiffRegion[] = [];

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = y * w + x;
      if (!diffBinary[idx] || visited[idx]) continue;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let pixels = 0;
      const stack: number[] = [idx];
      visited[idx] = 1;
      while (stack.length) {
        const cur = stack.pop()!;
        pixels += 1;
        const cy = Math.floor(cur / w);
        const cx = cur % w;
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minY = Math.min(minY, cy);
        maxY = Math.max(maxY, cy);

        const candidates: number[] = [];
        if (cx > 0) candidates.push(cur - 1);
        if (cx < w - 1) candidates.push(cur + 1);
        if (cy > 0) candidates.push(cur - w);
        if (cy < h - 1) candidates.push(cur + w);

        for (const n of candidates) {
          if (!diffBinary[n] || visited[n]) continue;
          visited[n] = 1;
          stack.push(n);
        }
      }
      if (pixels > 12) {
        regions.push({
          x: minX,
          y: minY,
          width: maxX - minX + 1,
          height: maxY - minY + 1,
          mismatchPixels: pixels,
        });
      }
    }
  }

  return regions.sort((a, b) => b.mismatchPixels - a.mismatchPixels).slice(0, 25);
}

/**
 * Pixel-level comparison for Playwright captures vs Figma exports.
 *
 * Heuristics flag likely **layout shift**, **spacing**, and **alignment** issues from diff structure
 * (not a substitute for DOM measurement — pair with {@link FigmaAgent} typography checks when needed).
 */
export class ScreenshotComparator {
  static comparePng(
    actualPng: Buffer,
    referencePng: Buffer,
    opts: ScreenshotCompareOptions = {},
  ): PixelComparisonResult {
    const threshold = opts.threshold ?? 0.12;
    const includeDiff = opts.includeDiffImage !== false;
    const alpha = opts.alpha ?? 0.1;

    let a = readPng(actualPng);
    let b = readPng(referencePng);
    let dimensionsWereNormalized = false;

    if (a.width !== b.width || a.height !== b.height) {
      dimensionsWereNormalized = true;
      if (opts.scaleActualToReference) {
        a = scalePng(a, b.width, b.height);
      } else if (opts.scaleReferenceToActual !== false) {
        b = scalePng(b, a.width, a.height);
      } else {
        throw new Error(
          `Dimension mismatch (actual ${a.width}×${a.height} vs reference ${b.width}×${b.height}) — enable scaling or match viewport to Figma frame.`,
        );
      }
    }

    const w = a.width;
    const h = a.height;
    const diff = new PNG({ width: w, height: h });

    const mismatchPixels = pixelmatch(a.data, b.data, diff.data, w, h, {
      threshold,
      alpha,
      includeAA: false,
    });

    const total = w * h;
    const mismatchRatio = mismatchPixels / total;

    const diffBinary = new Uint8Array(w * h);
    for (let i = 0; i < total; i += 1) {
      const di = i << 2;
      diffBinary[i] = diff.data[di]! + diff.data[di + 1]! + diff.data[di + 2]! > 0 ? 1 : 0;
    }

    const { row, col } = projectAxis(diffBinary, w, h);
    const spacingAnomalyScore = (bandScore(row) + bandScore(col)) / 2;
    const alignmentAnomalyScore = bandScore(row);
    const layoutShiftScore = layoutShiftFromDiff(diffBinary, w, h, mismatchRatio);

    const regions = clusterDiffRegions(diffBinary, w, h);

    log.info('Screenshot comparison complete', {
      mismatchRatio: Number(mismatchRatio.toFixed(4)),
      regions: regions.length,
      layoutShiftScore: Number(layoutShiftScore.toFixed(3)),
    });

    return {
      width: w,
      height: h,
      mismatchPixels,
      mismatchRatio,
      layoutShiftScore,
      spacingAnomalyScore,
      alignmentAnomalyScore,
      diffPng: includeDiff ? writePng(diff) : undefined,
      regions,
      dimensionsWereNormalized,
    };
  }
}

// AI Generated Code by Deloitte + Cursor (END)
