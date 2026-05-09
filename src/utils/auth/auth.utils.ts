// AI Generated Code by Deloitte + Cursor (BEGIN)
import fs from 'node:fs';
import path from 'node:path';

import { config } from '@config/index';
import { AemLoginPage } from '@pages/auth';
import { ensureDeloittePreprodAccessCookieOnContext } from '@utils/deloitte-preprod-access';
import { ensureDir } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import type { AemEnvironmentType } from '@config/index';
import type { Browser, BrowserContext, BrowserContextOptions, Page } from '@playwright/test';

const log = createLogger({ module: 'auth-utils' });

export interface AemAuthOptions {
  environment: AemEnvironmentType;
  baseUrl?: string;
  username?: string;
  password?: string;
  landingPath?: string;
  storageStatePath?: string;
  forceLogin?: boolean;
  browserContextOptions?: BrowserContextOptions;
  authStrategy?: 'password' | 'sso';
  ssoLoginId?: string;
}

export interface AemStorageStateInfo {
  environment: AemEnvironmentType;
  path: string;
  exists: boolean;
  lastModifiedAt?: string;
}

export function getAemStorageStatePath(environment: AemEnvironmentType): string {
  return path.resolve(process.cwd(), config.aem[environment].storageStatePath);
}

export function getAemStorageStateInfo(environment: AemEnvironmentType): AemStorageStateInfo {
  const storageStatePath = getAemStorageStatePath(environment);
  if (!fs.existsSync(storageStatePath)) {
    return { environment, path: storageStatePath, exists: false };
  }

  const stat = fs.statSync(storageStatePath);
  return {
    environment,
    path: storageStatePath,
    exists: true,
    lastModifiedAt: stat.mtime.toISOString(),
  };
}

export function hasAemStorageState(environment: AemEnvironmentType): boolean {
  return getAemStorageStateInfo(environment).exists;
}

export async function createAemAuthenticatedContext(
  browser: Browser,
  options: AemAuthOptions,
): Promise<BrowserContext> {
  const envConfig = config.aem[options.environment];
  const storageStatePath = path.resolve(
    process.cwd(),
    options.storageStatePath ?? envConfig.storageStatePath,
  );

  ensureDir(path.dirname(storageStatePath));

  if (!options.forceLogin && fs.existsSync(storageStatePath)) {
    log.info('Reusing existing AEM storageState', {
      environment: options.environment,
      storageStatePath,
    });
    const ctx = await browser.newContext({
      baseURL: options.baseUrl ?? envConfig.baseUrl,
      storageState: storageStatePath,
      ...options.browserContextOptions,
    });
    await ensureDeloittePreprodAccessCookieOnContext(ctx);
    return ctx;
  }

  log.info('Creating fresh AEM authenticated context', {
    environment: options.environment,
    baseUrl: options.baseUrl ?? envConfig.baseUrl,
    storageStatePath,
    forceLogin: options.forceLogin,
  });

  const context = await browser.newContext({
    baseURL: options.baseUrl ?? envConfig.baseUrl,
    ...options.browserContextOptions,
  });
  await ensureDeloittePreprodAccessCookieOnContext(context);
  const page = await context.newPage();

  try {
    await loginToAem(page, {
      ...options,
      storageStatePath,
    });
    return context;
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function loginToAem(page: Page, options: AemAuthOptions): Promise<void> {
  const loginPage = new AemLoginPage(page);
  await loginPage.login({
    environment: options.environment,
    baseUrl: options.baseUrl,
    username: options.username,
    password: options.password,
    landingPath: options.landingPath,
    storageStatePath: options.storageStatePath,
    authStrategy: options.authStrategy,
    ssoLoginId: options.ssoLoginId,
  });
}

export async function validateInvalidAemLogin(
  page: Page,
  options: {
    environment: AemEnvironmentType;
    username: string;
    password: string;
    baseUrl?: string;
  },
): Promise<void> {
  const loginPage = new AemLoginPage(page);
  await loginPage.expectInvalidLogin(options);
}
// AI Generated Code by Deloitte + Cursor (END)
