// AI Generated Code by Deloitte + Cursor (BEGIN)
import { BasePage } from '@pages/base';

import type { Locator, Page } from '@playwright/test';

export class DashboardPage extends BasePage {
  readonly path = '/dashboard';

  readonly welcomeBanner: Locator;
  readonly userMenu: Locator;
  readonly logoutButton: Locator;
  readonly searchInput: Locator;
  readonly profileLink: Locator;
  readonly notificationsBell: Locator;

  constructor(page: Page) {
    super(page);
    this.welcomeBanner = page.getByTestId('dashboard-welcome');
    this.userMenu = page.getByTestId('user-menu');
    this.logoutButton = page.getByTestId('logout-button');
    this.searchInput = page.getByTestId('global-search');
    this.profileLink = page.getByRole('link', { name: /profile/i });
    this.notificationsBell = page.getByTestId('notifications-bell');
  }

  async expectLoaded(): Promise<void> {
    await this.expectVisible(this.welcomeBanner);
    await this.expectUrlContains('/dashboard');
  }

  async logout(): Promise<void> {
    this.log.info('Logging out');
    await this.clickResilient(this.userMenu, 'user menu');
    await this.clickResilient(this.logoutButton, 'logout button');
  }

  async search(query: string): Promise<void> {
    this.log.info('Performing search', { query });
    await this.fillResilient(this.searchInput, query, 'search');
    await this.searchInput.press('Enter');
  }
}
// AI Generated Code by Deloitte + Cursor (END)
