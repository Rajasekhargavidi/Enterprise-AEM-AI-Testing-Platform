// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { request, type FullConfig } from '@playwright/test';

import { config } from '@config/index';
import { ensureDir, writeJson } from '@utils/helpers';
import { createLogger } from '@utils/logger';

import { writeAllureEnvironment } from './allure-environment';

const log = createLogger({ module: 'global-setup' });

export const STORAGE_STATE_PATH = path.resolve(process.cwd(), 'reports/.auth/user.json');

async function authenticateAndPersistState(): Promise<void> {
  log.info('Attempting to pre-authenticate standard user via API', {
    email: config.users.standard.email,
  });

  try {
    const ctx = await request.newContext({
      baseURL: config.apiBaseUrl,
      timeout: config.timeouts.default,
    });
    const res = await ctx.post('/auth/login', {
      data: {
        email: config.users.standard.email,
        password: config.users.standard.password,
      },
    });

    if (!res.ok()) {
      log.warn('Pre-auth call did not succeed; tests will perform UI login as needed.', {
        status: res.status(),
      });
      await ctx.dispose();
      return;
    }

    ensureDir(path.dirname(STORAGE_STATE_PATH));
    await ctx.storageState({ path: STORAGE_STATE_PATH });
    await ctx.dispose();
    log.info('Storage state persisted', { path: STORAGE_STATE_PATH });
  } catch (error) {
    log.warn('Pre-auth threw; tests will perform UI login as needed.', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function globalSetup(_pwConfig: FullConfig): Promise<void> {
  log.info('═════════════════════════════════════════════');
  log.info('Global setup starting', {
    environment: config.name,
    baseUrl: config.baseUrl,
    apiBaseUrl: config.apiBaseUrl,
    workers: config.execution.workers,
    headless: config.execution.headless,
  });
  log.info('═════════════════════════════════════════════');

  ensureDir(path.resolve(process.cwd(), 'reports/logs'));
  ensureDir(path.resolve(process.cwd(), 'reports/allure-results'));
  ensureDir(path.resolve(process.cwd(), 'reports/screenshots'));
  ensureDir(path.resolve(process.cwd(), 'reports/videos'));
  ensureDir(path.resolve(process.cwd(), 'reports/traces'));

  writeJson(path.resolve(process.cwd(), 'reports/run-metadata.json'), {
    startedAt: new Date().toISOString(),
    environment: config.name,
    baseUrl: config.baseUrl,
    nodeVersion: process.version,
    ci: Boolean(process.env.CI),
  });

  writeAllureEnvironment();
  await authenticateAndPersistState();
  log.info('Global setup complete');
}

export default globalSetup;
// AI Generated Code by Deloitte + Cursor (END)
