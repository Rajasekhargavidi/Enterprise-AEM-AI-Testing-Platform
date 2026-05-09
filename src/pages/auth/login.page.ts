// AI Generated Code by Deloitte + Cursor (BEGIN)
import { BasePage } from '@pages/base';

import type { Locator, Page } from '@playwright/test';

export class LoginPage extends BasePage {
  readonly path = '/login';

  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorBanner: Locator;
  readonly forgotPasswordLink: Locator;
  readonly rememberMeCheckbox: Locator;

  constructor(page: Page) {
    super(page);
    this.emailInput = page.getByTestId('login-email');
    this.passwordInput = page.getByTestId('login-password');
    this.submitButton = page.getByTestId('login-submit');
    this.errorBanner = page.getByTestId('login-error');
    this.forgotPasswordLink = page.getByRole('link', { name: /forgot password/i });
    this.rememberMeCheckbox = page.getByTestId('login-remember-me');
  }

  async login(email: string, password: string, remember = false): Promise<void> {
    this.log.info('Performing UI login', { email });
    await this.fillResilient(this.emailInput, email, 'email');
    await this.fillResilient(this.passwordInput, password, 'password');
    if (remember) {
      await this.rememberMeCheckbox.check();
    }
    await this.clickResilient(this.submitButton, 'submit');
  }

  async expectLoginError(message: string | RegExp): Promise<void> {
    await this.expectVisible(this.errorBanner);
    if (typeof message === 'string') {
      const text = await this.errorBanner.textContent();
      if (!text || !text.includes(message)) {
        throw new Error(`Expected error to contain "${message}" but was "${text}"`);
      }
    } else {
      const text = (await this.errorBanner.textContent()) ?? '';
      if (!message.test(text)) {
        throw new Error(`Expected error to match ${message} but was "${text}"`);
      }
    }
  }
}
// AI Generated Code by Deloitte + Cursor (END)
