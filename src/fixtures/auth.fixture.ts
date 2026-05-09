// AI Generated Code by Deloitte + Cursor (BEGIN)
import {
  test as base,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test';

import { config, type AemEnvironmentType } from '@config/index';
import { LoginPage } from '@pages/auth';
import {
  createAemAuthenticatedContext,
  getAemStorageStateInfo,
  loginToAem,
  validateInvalidAemLogin,
  type AemAuthOptions,
  type AemStorageStateInfo,
} from '@utils/auth';
import { createLogger } from '@utils/logger';

export type UserRole = 'standard' | 'admin';

export interface InvalidAemLoginInput {
  environment: AemEnvironmentType;
  username: string;
  password: string;
  baseUrl?: string;
}

export interface AuthFixtures {
  loginAs: (role: UserRole) => Promise<BrowserContext>;
  loginToAem: (page: Page, options: AemAuthOptions) => Promise<void>;
  expectInvalidAemLogin: (page: Page, options: InvalidAemLoginInput) => Promise<void>;
  createAemContext: (options: AemAuthOptions) => Promise<BrowserContext>;
  aemAuthorContext: BrowserContext;
  aemPublishContext: BrowserContext;
  getAemStorageStateInfo: (environment: AemEnvironmentType) => AemStorageStateInfo;
}

const log = createLogger({ module: 'auth-fixture' });

export const authTest = base.extend<AuthFixtures>({
  loginAs: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];

    async function loginAs(role: UserRole): Promise<BrowserContext> {
      const credentials = role === 'admin' ? config.users.admin : config.users.standard;
      log.info('Creating authenticated context', { role });

      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const loginPage = new LoginPage(page);
      await loginPage.goto();
      await loginPage.login(credentials.email, credentials.password);
      await page.waitForLoadState('domcontentloaded');
      contexts.push(ctx);
      return ctx;
    }

    await use(loginAs);

    for (const ctx of contexts) {
      await ctx.close();
    }
  },

  loginToAem: async ({}, use) => {
    await use(loginToAem);
  },

  expectInvalidAemLogin: async ({}, use) => {
    await use(validateInvalidAemLogin);
  },

  createAemContext: async ({ browser }, use) => {
    const contexts: BrowserContext[] = [];

    async function createAemContext(options: AemAuthOptions): Promise<BrowserContext> {
      const context = await createAemAuthenticatedContext(browser, options);
      contexts.push(context);
      return context;
    }

    await use(createAemContext);

    for (const context of contexts) {
      await context.close();
    }
  },

  aemAuthorContext: async ({ browser }, use) => {
    const context = await createAemAuthenticatedContext(browser, {
      environment: 'author',
      browserContextOptions: defaultAemContextOptions(),
    });
    await use(context);
    await context.close();
  },

  aemPublishContext: async ({ browser }, use) => {
    const context = await createAemAuthenticatedContext(browser, {
      environment: 'publish',
      browserContextOptions: defaultAemContextOptions(),
    });
    await use(context);
    await context.close();
  },

  getAemStorageStateInfo: async ({}, use) => {
    await use(getAemStorageStateInfo);
  },
});

function defaultAemContextOptions(): BrowserContextOptions {
  return {
    ignoreHTTPSErrors: true,
    viewport: { width: 1920, height: 1080 },
    acceptDownloads: true,
  };
}
// AI Generated Code by Deloitte + Cursor (END)
