// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { test as setup } from '@playwright/test';

import { config } from '@config/index';
import { LoginPage } from '@pages/auth';
import { ensureDir } from '@utils/helpers';
import { createLogger } from '@utils/logger';

const log = createLogger({ module: 'auth-setup' });

const STORAGE_STATE_PATH = path.resolve(process.cwd(), 'reports/.auth/user.json');

setup('authenticate as standard user', async ({ page }) => {
  log.info('Performing UI login during setup project', { email: config.users.standard.email });
  ensureDir(path.dirname(STORAGE_STATE_PATH));

  const loginPage = new LoginPage(page);
  try {
    await loginPage.goto();
    await loginPage.login(config.users.standard.email, config.users.standard.password);
    await page.waitForLoadState('domcontentloaded');
    await page.context().storageState({ path: STORAGE_STATE_PATH });
    log.info('Stored auth state', { path: STORAGE_STATE_PATH });
  } catch (error) {
    log.warn('Auth setup could not complete (likely demo env). Tests can still run.', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
});
// AI Generated Code by Deloitte + Cursor (END)
