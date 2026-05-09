// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { config } from '@config/index';
import { ensureDir, retry, timestamp } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import type { AemEnvironmentType, UserCredentials } from '@config/index';

export type AemAuthStrategy = 'password' | 'sso';

export interface AemLoginOptions {
  environment: AemEnvironmentType;
  baseUrl?: string;
  username?: string;
  password?: string;
  landingPath?: string;
  storageStatePath?: string;
  maxAttempts?: number;
  /** Overrides automatic strategy (prod SSO vs password). */
  authStrategy?: AemAuthStrategy;
  /** Corporate SSO identity when `authStrategy` is `sso` (typically email). */
  ssoLoginId?: string;
}

export interface AemInvalidLoginOptions {
  environment: AemEnvironmentType;
  username: string;
  password: string;
  baseUrl?: string;
}

export class AemLoginPage {
  readonly page: Page;
  private readonly log: Logger;

  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly signInButton: Locator;
  readonly invalidLoginMessage: Locator;
  readonly loadingIndicator: Locator;
  readonly shellHeader: Locator;
  readonly userMenu: Locator;

  constructor(page: Page) {
    this.page = page;
    this.log = createLogger({ module: 'AemLoginPage' });
    this.usernameInput = page
      .locator(
        [
          'input[name="j_username"]',
          'input[name="username"]',
          'input[name="user"]',
          'input[type="email"]',
          'input[autocomplete="username"]',
          '#username',
          '#j_username',
        ].join(', '),
      )
      .first();
    this.passwordInput = page
      .locator(
        [
          'input[name="j_password"]',
          'input[name="password"]',
          'input[type="password"]',
          'input[autocomplete="current-password"]',
          '#password',
          '#j_password',
        ].join(', '),
      )
      .first();
    this.signInButton = page
      .getByRole('button', { name: /sign in|log in|login|submit/i })
      .or(page.locator('button[type="submit"], input[type="submit"], coral-button[type="submit"]'))
      .first();
    this.invalidLoginMessage = page
      .locator(
        [
          '[role="alert"]',
          '.coral-Alert',
          '.foundation-form-response',
          '.error',
          '.login-error',
          '[data-testid="login-error"]',
        ].join(', '),
      )
      .filter({ hasText: /invalid|incorrect|failed|denied|unauthorized|try again/i })
      .first();
    this.loadingIndicator = page
      .locator(
        [
          '[aria-busy="true"]',
          '.foundation-ui-wait',
          '.coral-Wait',
          '.coral3-Wait',
          '.granite-shell-loading',
          '.loading',
        ].join(', '),
      )
      .first();
    this.shellHeader = page
      .locator(
        [
          'coral-shell',
          'coral-shell-header',
          '.granite-shell',
          '.foundation-layout-panel-header',
          '[data-foundation-layout-panel-header]',
        ].join(', '),
      )
      .first();
    this.userMenu = page
      .locator(
        [
          '[data-foundation-toggleable-control-src*="user"]',
          'button[aria-label*="User"]',
          'button[title*="User"]',
          '.granite-shell-user',
          'coral-shell-user',
        ].join(', '),
      )
      .first();
  }

  async gotoLogin(baseUrl: string, strategy: AemAuthStrategy = 'password'): Promise<void> {
    const loginUrl = new URL('/libs/granite/core/content/login.html', baseUrl).toString();
    this.log.info('Navigating to AEM login page', { loginUrl, strategy });
    await this.page.goto(loginUrl, {
      waitUntil: 'domcontentloaded',
      timeout: config.timeouts.navigation,
    });
    await this.waitForLoginReady(strategy);
  }

  async login(options: AemLoginOptions): Promise<void> {
    const envConfig = config.aem[options.environment];
    const credentials: UserCredentials = {
      email: options.username ?? envConfig.credentials.email,
      password: options.password ?? envConfig.credentials.password,
    };
    const baseUrl = options.baseUrl ?? envConfig.baseUrl;
    const maxAttempts = options.maxAttempts ?? config.retry.maxRetries + 1;

    await retry(
      async (attempt) => {
        const strategy = this.resolveAuthStrategy(options, credentials);
        this.log.info('Starting AEM login attempt', {
          environment: options.environment,
          baseUrl,
          username: credentials.email,
          strategy,
          attempt,
        });

        try {
          await this.gotoLogin(baseUrl, strategy);

          if (strategy === 'sso') {
            const ssoHint =
              options.ssoLoginId?.trim() ||
              config.aem.prodAuth.ssoLoginId.trim() ||
              credentials.email.trim();
            if (!ssoHint) {
              throw new Error(
                '[AEM SSO] Missing corporate email / SSO id: set AEM_PROD_SSO_LOGIN_ID, USER_EMAIL, or AEM_AUTHOR_USERNAME (email).',
              );
            }
            await this.runEmailFirstSsoFlow(ssoHint);
          } else {
            await this.fillCredentials(credentials);
            await this.submit();
          }
          const expectTimeout =
            strategy === 'sso'
              ? Math.max(config.timeouts.expect * 3, config.timeouts.navigation)
              : undefined;
          await this.waitForAuthenticatedState(options.landingPath, baseUrl, expectTimeout);
          await this.persistStorageState(options.storageStatePath ?? envConfig.storageStatePath);
        } catch (error) {
          const screenshotPath = await this.captureFailureScreenshot(
            `aem-login-${options.environment}-attempt-${attempt}`,
          );
          this.log.error('AEM login attempt failed', {
            environment: options.environment,
            attempt,
            screenshotPath,
            error: error instanceof Error ? error.message : String(error),
          });
          throw error;
        }
      },
      {
        maxAttempts,
        delayMs: config.retry.retryDelayMs,
        description: `AEM ${options.environment} login`,
      },
    );
  }

  async expectInvalidLogin(options: AemInvalidLoginOptions): Promise<void> {
    const baseUrl = options.baseUrl ?? config.aem[options.environment].baseUrl;
    this.log.info('Validating invalid AEM login flow', {
      environment: options.environment,
      username: options.username,
    });

    await this.gotoLogin(baseUrl, 'password');
    await this.fillCredentials({
      email: options.username,
      password: options.password,
    });
    await this.submit();

    await expect(this.invalidLoginMessage).toBeVisible({
      timeout: config.timeouts.expect,
    });
    await expect(this.page).toHaveURL(/login|j_security_check/i);
  }

  async waitForLoginForm(): Promise<void> {
    await this.waitForLoginReady('password');
  }

  /** Granite login ready: password flow requires both user + password fields. */
  private async waitForLoginReady(strategy: AemAuthStrategy): Promise<void> {
    await this.waitForSlowLoadingToFinish();
    if (strategy === 'password') {
      await expect(this.usernameInput).toBeVisible({ timeout: config.timeouts.navigation });
      await expect(this.passwordInput).toBeVisible({ timeout: config.timeouts.navigation });
      return;
    }

    // SSO / email-first: IdP may show only email or only "Sign in with Adobe" before password.
    const ssoEntry = this.page
      .locator(
        [
          'input[type="email"]',
          'input[name="username"]',
          'input[name="UserName"]',
          'input[name="loginfmt"]',
          'input[name="j_username"]',
          'input#username',
          'input#j_username',
          'input#i0116',
          'input[id="okta-signin-username"]',
        ].join(', '),
      )
      .or(
        this.page.getByRole('link', {
          name: /sign in with|adobe id|company|corporate|enterprise|sso|federated/i,
        }),
      )
      .or(
        this.page.getByRole('button', {
          name: /sign in with|adobe|company|corporate|enterprise|federated/i,
        }),
      );

    await expect(ssoEntry.first()).toBeVisible({ timeout: config.timeouts.navigation });
  }

  async waitForAuthenticatedState(
    landingPath = '/aem/start.html',
    baseUrl?: string,
    expectTimeoutMs?: number,
  ): Promise<void> {
    const expectTimeout = expectTimeoutMs ?? config.timeouts.expect;
    const targetUrl = new URL(landingPath, baseUrl ?? this.page.url()).toString();
    await this.page.waitForLoadState('domcontentloaded', { timeout: config.timeouts.navigation });
    await this.waitForSlowLoadingToFinish();

    try {
      await expect(this.page).toHaveURL(/\/(aem|sites|assets|projects|mnt\/overlay)\//i, {
        timeout: expectTimeout,
      });
    } catch {
      await this.page.goto(targetUrl, {
        waitUntil: 'domcontentloaded',
        timeout: config.timeouts.navigation,
      });
      await this.waitForSlowLoadingToFinish();
      await expect(this.shellHeader.or(this.userMenu).first()).toBeVisible({
        timeout: expectTimeout,
      });
    }
  }

  private resolveAuthStrategy(
    options: AemLoginOptions,
    credentials: UserCredentials,
  ): AemAuthStrategy {
    if (options.authStrategy) return options.authStrategy;

    const ssoHint = (
      options.ssoLoginId?.trim() ||
      config.aem.prodAuth.ssoLoginId.trim() ||
      credentials.email.trim()
    ).trim();
    const password = (options.password ?? credentials.password ?? '').trim();

    if (config.name !== 'prod') {
      return 'password';
    }

    if (ssoHint && (config.aem.prodAuth.useSso || !password)) {
      return 'sso';
    }

    return 'password';
  }

  private ssoIdentityInput(): Locator {
    return this.page
      .locator(
        [
          'input[type="email"]',
          'input[name="username"]',
          'input[name="UserName"]',
          'input[name="loginfmt"]',
          'input[name="j_username"]',
          'input#username',
          'input#j_username',
          'input#i0116',
          'input[id="okta-signin-username"]',
          'input[autocomplete="username"]',
        ].join(', '),
      )
      .first();
  }

  /**
   * Adobe IMS / enterprise email-first SSO: optional "Sign in with…" → fill
   * corporate email → advance through Next/Continue on known IdP screens.
   * MFA / device-code flows still need headed runs or a saved `storageState`.
   */
  private async runEmailFirstSsoFlow(identity: string): Promise<void> {
    this.log.info('[AEM SSO] Email-first IdP flow', { identityDomain: identity.split('@')[1] });

    const enterpriseCtas = this.page
      .getByRole('link', {
        name: /sign in with|adobe id|company|corporate|enterprise|federated|sso/i,
      })
      .or(
        this.page.getByRole('button', {
          name: /sign in with|adobe|company|corporate|enterprise|federated/i,
        }),
      );

    const email = this.ssoIdentityInput();
    const emailVisible = await email.isVisible({ timeout: 2_500 }).catch(() => false);
    if (!emailVisible && (await enterpriseCtas.count()) > 0) {
      await enterpriseCtas.first().click({ timeout: config.timeouts.action });
      await this.waitForSlowLoadingToFinish();
    }

    await expect(email).toBeVisible({ timeout: config.timeouts.navigation });
    await email.click({ timeout: config.timeouts.action }).catch(() => undefined);
    await email.fill(identity, { timeout: config.timeouts.action });

    for (let step = 0; step < 5; step++) {
      await this.clickSsoProgressControl();
      await this.page.waitForLoadState('domcontentloaded', { timeout: config.timeouts.navigation });
      await this.waitForSlowLoadingToFinish();

      if (
        await this.shellHeader
          .or(this.userMenu)
          .first()
          .isVisible({ timeout: 1_500 })
          .catch(() => false)
      ) {
        break;
      }

      const onAemGranite = /\/libs\/granite\/core\/content\/login/i.test(this.page.url());
      if (
        !onAemGranite &&
        (await this.passwordInput.isVisible({ timeout: 1_200 }).catch(() => false))
      ) {
        this.log.warn(
          '[AEM SSO] IdP presented a password field — complete sign-in (MFA) in headed mode or reuse reports/.auth storageState.',
        );
        break;
      }
    }
  }

  private async clickSsoProgressControl(): Promise<void> {
    const named = this.page.getByRole('button', {
      name: /^(next|continue|sign in|submit|verify|yes)$/i,
    });
    const idpSubmit = this.page.locator(
      'input[type="submit"][value*="Next" i], input[type="submit"][value*="Sign in" i]',
    );
    const chain = named.or(idpSubmit).or(this.signInButton);
    if ((await chain.count()) === 0) return;
    await chain
      .first()
      .click({ timeout: config.timeouts.action })
      .catch(() => undefined);
  }

  private async fillCredentials(credentials: UserCredentials): Promise<void> {
    await this.usernameInput.fill(credentials.email, { timeout: config.timeouts.action });
    await this.passwordInput.fill(credentials.password, { timeout: config.timeouts.action });
  }

  private async submit(): Promise<void> {
    await Promise.all([
      this.page
        .waitForLoadState('domcontentloaded', { timeout: config.timeouts.navigation })
        .catch(() => undefined),
      this.signInButton.click({ timeout: config.timeouts.action }),
    ]);
    await this.waitForSlowLoadingToFinish();
  }

  private async waitForSlowLoadingToFinish(): Promise<void> {
    await this.loadingIndicator
      .waitFor({ state: 'hidden', timeout: config.timeouts.navigation })
      .catch(() => undefined);
  }

  private async persistStorageState(storageStatePath: string): Promise<void> {
    const absolutePath = path.resolve(process.cwd(), storageStatePath);
    ensureDir(path.dirname(absolutePath));
    await this.page.context().storageState({ path: absolutePath });
    this.log.info('AEM storageState persisted', { storageStatePath: absolutePath });
  }

  private async captureFailureScreenshot(name: string): Promise<string> {
    const dir = path.resolve(process.cwd(), 'reports/screenshots/aem-auth');
    ensureDir(dir);
    const filePath = path.join(dir, `${name}-${timestamp()}.png`);
    await this.page.screenshot({ path: filePath, fullPage: true }).catch(() => undefined);
    return filePath;
  }
}
// AI Generated Code by Deloitte + Cursor (END)
