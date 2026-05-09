// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';

import { config as appConfig } from './src/config';

const isCI = Boolean(process.env.CI);

/** AEM priority template regression — excluded from default multi-browser matrix; see `aem-priority-templates` project. */
const AEM_PRIORITY_TMPL_SUITE = /aem-priority-templates\.regression\.spec\.ts$/;

export default defineConfig({
  testDir: './src/tests',
  outputDir: './reports/test-results',

  timeout: appConfig.timeouts.default,
  expect: {
    timeout: appConfig.timeouts.expect,
    toHaveScreenshot: {
      threshold: appConfig.visual.threshold,
      maxDiffPixelRatio: 0.02,
      animations: 'disabled',
      caret: 'hide',
    },
    toMatchSnapshot: {
      threshold: appConfig.visual.threshold,
    },
  },

  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? appConfig.retry.maxRetries : Math.min(1, appConfig.retry.maxRetries),
  workers: isCI ? appConfig.execution.workers : undefined,

  globalSetup: require.resolve('./src/setup/global-setup'),
  globalTeardown: require.resolve('./src/setup/global-teardown'),

  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html-report', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['json', { outputFile: 'reports/json/results.json' }],
    [
      'allure-playwright',
      {
        outputFolder: 'reports/allure-results',
        detail: true,
        suiteTitle: true,
        environmentInfo: {
          environment: appConfig.name,
          baseUrl: appConfig.baseUrl,
          apiBaseUrl: appConfig.apiBaseUrl,
          nodeVersion: process.version,
          os: process.platform,
        },
      },
    ],
    ['./src/utils/reporters/custom-reporter.ts'],
  ],

  use: {
    baseURL: appConfig.baseUrl,
    headless: appConfig.execution.headless,
    launchOptions: {
      slowMo: appConfig.execution.slowMo,
    },
    actionTimeout: appConfig.timeouts.action,
    navigationTimeout: appConfig.timeouts.navigation,

    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',

    viewport: { width: 1920, height: 1080 },
    ignoreHTTPSErrors: true,
    acceptDownloads: true,

    extraHTTPHeaders: {
      'x-test-run-id': process.env.RUN_ID ?? `local-${Date.now()}`,
    },

    testIdAttribute: 'data-testid',
  },

  projects: [
    {
      name: 'setup',
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: 'chromium',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      use: { ...devices['Desktop Chrome'] },
      dependencies: ['setup'],
    },
    {
      name: 'firefox',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      use: { ...devices['Desktop Firefox'] },
      dependencies: ['setup'],
    },
    {
      name: 'webkit',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      use: { ...devices['Desktop Safari'] },
      dependencies: ['setup'],
    },
    {
      name: 'mobile-chrome',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      use: { ...devices['Pixel 7'] },
      dependencies: ['setup'],
    },
    {
      name: 'mobile-safari',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      use: { ...devices['iPhone 14'] },
      dependencies: ['setup'],
    },
    {
      name: 'api',
      testIgnore: AEM_PRIORITY_TMPL_SUITE,
      testMatch: /.*api.*\.spec\.ts/,
      use: {
        baseURL: appConfig.apiBaseUrl,
      },
    },
    {
      name: 'aem-priority-templates',
      testMatch: AEM_PRIORITY_TMPL_SUITE,
      timeout: Number(process.env.AEM_PRIORITY_REGRESSION_SUITE_TIMEOUT_MS ?? 3_600_000),
      workers: Math.max(
        1,
        Number.parseInt(process.env.PW_PRIORITY_TEMPLATE_WORKERS ?? '1', 10) || 1,
      ),
      dependencies: ['setup'],
      fullyParallel: false,
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  snapshotPathTemplate: path.posix.join(
    'src',
    'visual',
    'baselines',
    '{projectName}',
    '{testFilePath}',
    '{arg}{ext}',
  ),

  updateSnapshots: appConfig.visual.updateSnapshots ? 'all' : 'missing',
});
// AI Generated Code by Deloitte + Cursor (END)
