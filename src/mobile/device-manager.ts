// AI Generated Code by Deloitte + Cursor (BEGIN)

import { devices, type BrowserContextOptions } from '@playwright/test';

/**
 * High-level device buckets for AEM mobile validation (Playwright emulation).
 */
export type MobileDeviceCategory = 'iphone' | 'android' | 'tablet';

export interface MobileDeviceDefinition {
  readonly id: string;
  readonly label: string;
  readonly category: MobileDeviceCategory;
  /** Merged into `browser.newContext(...)`. */
  readonly contextOptions: BrowserContextOptions;
}

const base = (opts: BrowserContextOptions): BrowserContextOptions => ({
  ignoreHTTPSErrors: true,
  acceptDownloads: true,
  ...opts,
});

/** Curated presets aligned to `Supported Devices` (iPhone / Android / Tablet). */
export const MOBILE_DEVICE_REGISTRY: Record<string, MobileDeviceDefinition> = {
  'iphone-14': {
    id: 'iphone-14',
    label: 'iPhone 14',
    category: 'iphone',
    contextOptions: base({ ...devices['iPhone 14'] }),
  },
  'iphone-13': {
    id: 'iphone-13',
    label: 'iPhone 13',
    category: 'iphone',
    contextOptions: base({ ...devices['iPhone 13'] }),
  },
  'iphone-se': {
    id: 'iphone-se',
    label: 'iPhone SE',
    category: 'iphone',
    contextOptions: base({ ...devices['iPhone SE'] }),
  },
  'pixel-7': {
    id: 'pixel-7',
    label: 'Pixel 7',
    category: 'android',
    contextOptions: base({ ...devices['Pixel 7'] }),
  },
  'pixel-5': {
    id: 'pixel-5',
    label: 'Pixel 5',
    category: 'android',
    contextOptions: base({ ...devices['Pixel 5'] }),
  },
  'galaxy-s9-plus': {
    id: 'galaxy-s9-plus',
    label: 'Galaxy S9+',
    category: 'android',
    contextOptions: base({ ...devices['Galaxy S9+'] }),
  },
  'ipad-mini': {
    id: 'ipad-mini',
    label: 'iPad Mini',
    category: 'tablet',
    contextOptions: base({ ...devices['iPad Mini'] }),
  },
  'ipad-pro-11': {
    id: 'ipad-pro-11',
    label: 'iPad Pro 11',
    category: 'tablet',
    contextOptions: base({ ...devices['iPad Pro 11'] }),
  },
};

export const DEFAULT_MOBILE_VALIDATION_DEVICE_IDS: readonly string[] = [
  'iphone-14',
  'pixel-7',
  'ipad-pro-11',
] as const;

export class MobileDeviceManager {
  resolve(id: string): MobileDeviceDefinition {
    const def = MOBILE_DEVICE_REGISTRY[id];
    if (!def) {
      const known = Object.keys(MOBILE_DEVICE_REGISTRY).sort().join(', ');
      throw new Error(`Unknown mobile device preset "${id}". Known ids: ${known}`);
    }
    return def;
  }

  /** Playwright context options for `browser.newContext(...)`. */
  getContextOptions(
    deviceId: string,
    overrides: BrowserContextOptions = {},
  ): BrowserContextOptions {
    const { contextOptions } = this.resolve(deviceId);
    return { ...contextOptions, ...overrides };
  }

  list(ids?: readonly string[]): MobileDeviceDefinition[] {
    const keys = ids?.length ? [...ids] : [...DEFAULT_MOBILE_VALIDATION_DEVICE_IDS];
    return keys.map((k) => this.resolve(k));
  }

  listByCategory(category: MobileDeviceCategory): MobileDeviceDefinition[] {
    return Object.values(MOBILE_DEVICE_REGISTRY).filter((d) => d.category === category);
  }
}

/** Shared singleton-style helper for tests + agents. */
export const mobileDeviceManager = new MobileDeviceManager();

// AI Generated Code by Deloitte + Cursor (END)
