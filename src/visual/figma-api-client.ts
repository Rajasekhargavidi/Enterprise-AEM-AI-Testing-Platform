// AI Generated Code by Deloitte + Cursor (BEGIN)

import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'figma-api-client' });

const FIGMA_API_BASE = 'https://api.figma.com/v1';

export interface FigmaClientOptions {
  /** Personal access token; defaults to `process.env.FIGMA_ACCESS_TOKEN`. */
  accessToken?: string;
  fetchImpl?: typeof fetch;
}

/** Subset of Figma file JSON used for typography / bounds heuristics. */
export interface FigmaNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  children?: FigmaNode[];
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  style?: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    letterSpacing?: number;
    lineHeightPx?: number;
  };
  characters?: string;
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  itemSpacing?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
}

export interface FigmaFilePayload {
  name: string;
  lastModified?: string;
  document: FigmaNode;
}

/**
 * Lightweight Figma REST client (file JSON + raster exports).
 *
 * @see https://www.figma.com/developers/api
 */
export class FigmaApiClient {
  private readonly token: string;

  private readonly fetchFn: typeof fetch;

  constructor(opts: FigmaClientOptions = {}) {
    const token = opts.accessToken ?? process.env.FIGMA_ACCESS_TOKEN;
    if (!token?.trim()) {
      throw new Error(
        'Figma access token missing — set FIGMA_ACCESS_TOKEN or pass `accessToken` to FigmaApiClient.',
      );
    }
    this.token = token.trim();
    this.fetchFn = opts.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  private headers(): HeadersInit {
    return { 'X-Figma-Token': this.token };
  }

  async getFile(fileKey: string): Promise<FigmaFilePayload> {
    const url = `${FIGMA_API_BASE}/files/${encodeURIComponent(fileKey)}`;
    log.info('Figma GET file', { fileKey });
    const res = await this.fetchFn(url, { headers: this.headers() });
    if (!res.ok) {
      throw new Error(`Figma file request failed (${res.status}): ${await res.text()}`);
    }
    return (await res.json()) as FigmaFilePayload;
  }

  /**
   * Returns temporary raster URLs keyed by node id (PNG/JPG). Caller should download immediately.
   */
  async getImageExportUrls(
    fileKey: string,
    nodeIds: readonly string[],
    options: { format?: 'png' | 'jpg' | 'svg' | 'pdf'; scale?: number } = {},
  ): Promise<Record<string, string | null>> {
    const format = options.format ?? 'png';
    const scale = options.scale ?? 2;
    const batchSize = 20;
    const out: Record<string, string | null> = {};

    for (let i = 0; i < nodeIds.length; i += batchSize) {
      const slice = nodeIds.slice(i, i + batchSize);
      const params = new URLSearchParams({
        ids: slice.join(','),
        format,
        scale: String(scale),
      });
      const url = `${FIGMA_API_BASE}/images/${encodeURIComponent(fileKey)}?${params.toString()}`;
      const res = await this.fetchFn(url, { headers: this.headers() });
      if (!res.ok) {
        throw new Error(`Figma images request failed (${res.status}): ${await res.text()}`);
      }
      const body = (await res.json()) as { images: Record<string, string | null> };
      Object.assign(out, body.images ?? {});
      log.debug('Figma batch image urls', { count: slice.length });
    }

    return out;
  }

  /** Resolve export URL to raw bytes (PNG/JPG/SVG/PDF depending on requested format). */
  async fetchExportBuffer(url: string): Promise<Buffer> {
    const res = await this.fetchFn(url);
    if (!res.ok) {
      throw new Error(`Figma export download failed (${res.status})`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    log.debug('Downloaded Figma export', { bytes: buf.length });
    return buf;
  }

  async renderNodesToPng(
    fileKey: string,
    nodeIds: readonly string[],
    scale = 2,
  ): Promise<Map<string, Buffer>> {
    const urls = await this.getImageExportUrls(fileKey, nodeIds, { format: 'png', scale });
    const map = new Map<string, Buffer>();
    for (const id of nodeIds) {
      const href = urls[id];
      if (!href) {
        log.warn('Figma did not return an image URL for node', { id });
        continue;
      }
      map.set(id, await this.fetchExportBuffer(href));
    }
    return map;
  }

  static findNodeById(root: FigmaNode, nodeId: string): FigmaNode | undefined {
    const normalized = normalizeFigmaNodeId(nodeId);
    const stack: FigmaNode[] = [root];
    while (stack.length) {
      const n = stack.pop()!;
      if (normalizeFigmaNodeId(n.id) === normalized) return n;
      if (n.children?.length) stack.push(...n.children);
    }
    return undefined;
  }

  /** Collect TEXT nodes under a subtree for typography cross-checks. */
  static collectTextNodes(root: FigmaNode): FigmaNode[] {
    const out: FigmaNode[] = [];
    const walk = (n: FigmaNode): void => {
      if (n.type === 'TEXT' && n.visible !== false) out.push(n);
      n.children?.forEach(walk);
    };
    walk(root);
    return out;
  }

  /** Collect FRAME / COMPONENT / INSTANCE children with bounds (layout / spacing heuristics). */
  static collectLayoutChildren(node: FigmaNode): FigmaNode[] {
    return (node.children ?? []).filter(
      (c) => c.visible !== false && c.absoluteBoundingBox && c.absoluteBoundingBox.width > 0,
    );
  }
}

/** Figma URLs use `1-23` while API ids use `1:23`. */
export function normalizeFigmaNodeId(id: string): string {
  return id.trim().replace(/-/g, ':');
}

export function parseFigmaUrl(url: string): { fileKey: string; nodeId?: string } {
  const fileMatch = /figma\.com\/(?:file|design|proto)\/([0-9a-zA-Z]+)/.exec(url);
  const fileKey = fileMatch?.[1] ?? '';
  const nodeMatch = /node-id=([^&]+)/.exec(url);
  const raw = nodeMatch?.[1];
  const nodeId = raw ? normalizeFigmaNodeId(decodeURIComponent(raw)) : undefined;
  return { fileKey, nodeId };
}

// AI Generated Code by Deloitte + Cursor (END)
