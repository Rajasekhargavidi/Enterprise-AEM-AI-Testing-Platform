// AI Generated Code by Deloitte + Cursor (BEGIN)
import { test as base, type Page } from '@playwright/test';

import { A11yRunner } from '@accessibility/index';
import { AnalyticsCollector } from '@analytics/index';
import { config as appConfig, type AppConfig } from '@config/index';
import { LoginPage } from '@pages/auth';
import { DashboardPage } from '@pages/dashboard';
import { ApiClient } from '@utils/api';
import { createLogger, type Logger } from '@utils/logger';
import { VisualRunner } from '@visual/index';

export interface TestFixtures {
  config: AppConfig;
  logger: Logger;
  apiClient: ApiClient;
  authenticatedPage: Page;
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  analytics: AnalyticsCollector;
  a11y: typeof A11yRunner;
  visual: typeof VisualRunner;
}

export interface WorkerFixtures {
  workerLogger: Logger;
}

export const test = base.extend<TestFixtures, WorkerFixtures>({
  config: [
    async ({}, use) => {
      await use(appConfig);
    },
    { scope: 'test' },
  ],

  workerLogger: [
    async ({}, use, workerInfo) => {
      const log = createLogger({ scope: 'worker', workerIndex: workerInfo.workerIndex });
      log.info('Worker started');
      await use(log);
      log.info('Worker finished');
    },
    { scope: 'worker' },
  ],

  logger: async ({ workerLogger }, use, testInfo) => {
    const log = workerLogger.child({
      test: testInfo.title,
      file: testInfo.file,
      retry: testInfo.retry,
    });
    log.info(`▶ Starting: ${testInfo.titlePath.join(' > ')}`);
    await use(log);
    log.info(`■ Finished: ${testInfo.title}`, {
      status: testInfo.status,
      durationMs: testInfo.duration,
    });
  },

  apiClient: async ({ config }, use) => {
    const client = new ApiClient({ baseURL: config.apiBaseUrl, token: config.apiToken });
    await client.init();
    await use(client);
    await client.dispose();
  },

  authenticatedPage: async ({ page, loginPage, config, logger }, use) => {
    logger.info('Setting up authenticated page session');
    try {
      await loginPage.goto();
      await loginPage.login(config.users.standard.email, config.users.standard.password);
      await page.waitForLoadState('domcontentloaded');
    } catch (error) {
      logger.warn('Authentication step failed; continuing with unauthenticated page', {
        error: error instanceof Error ? error.message : String(error),
      });
    }
    await use(page);
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  analytics: async ({ page, config }, use, testInfo) => {
    const collector = new AnalyticsCollector();
    if (config.analytics.enabled) {
      collector.attach(page);
    }
    await use(collector);
    if (config.analytics.enabled) {
      collector.detach(page);
      const events = collector.getEvents();
      if (events.length > 0) {
        await testInfo.attach('analytics-events.json', {
          body: JSON.stringify(events, null, 2),
          contentType: 'application/json',
        });
      }
    }
  },

  a11y: async ({}, use) => {
    await use(A11yRunner);
  },

  visual: async ({}, use) => {
    await use(VisualRunner);
  },

  page: async ({ page }, use, testInfo) => {
    const log = createLogger({ test: testInfo.title });

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        log.warn('Browser console error', { text: msg.text(), location: msg.location() });
      }
    });
    page.on('pageerror', (error) => {
      log.error('Page error', { message: error.message });
    });

    await use(page);

    if (testInfo.status !== testInfo.expectedStatus) {
      try {
        const buffer = await page.screenshot({ fullPage: true });
        await testInfo.attach('failure-screenshot.png', {
          body: buffer,
          contentType: 'image/png',
        });
      } catch {
        // page may already be closed
      }
    }
  },
});

export { expect } from '@playwright/test';
// AI Generated Code by Deloitte + Cursor (END)
