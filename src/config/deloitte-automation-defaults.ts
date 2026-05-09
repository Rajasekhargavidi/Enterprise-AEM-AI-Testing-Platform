// AI Generated Code by Deloitte + Cursor (BEGIN)

import type { EnvironmentName } from './config.types';

/**
 * Deloitte-shared automation identities for Playwright defaults (NODE_ENV‑aware).
 * Env vars always override (`USER_PASSWORD`, `AEM_AUTHOR_PASSWORD`, `AEM_PROD_SSO_LOGIN_ID`, …).
 */

/** QA + staging AEM / www* password automation user. */
export const DELOITTE_AUTOMATION_USERNAME = 'automationtester';

/** NODE_ENV=qa | dev fallback when passwords are unset. */
export const DELOITTE_QA_AUTOMATION_PASSWORD = 'x86qmHi9kA5l';

/** NODE_ENV=staging fallback when passwords are unset. */
export const DELOITTE_STAGING_AUTOMATION_PASSWORD = 'VMHD4KsSw44YmGB';

/** Prod Adobe IMS / corporate SSO email for AEM author (password flow not used when SSO defaults apply). */
export const DELOITTE_PROD_SSO_LOGIN_EMAIL = 'rgavidi@deloitte.com';

export function defaultAutomationEmail(env: EnvironmentName): string {
  return env === 'prod' ? DELOITTE_PROD_SSO_LOGIN_EMAIL : DELOITTE_AUTOMATION_USERNAME;
}

export function defaultAutomationPassword(env: EnvironmentName): string | undefined {
  if (env === 'prod') return undefined;
  if (env === 'staging') return DELOITTE_STAGING_AUTOMATION_PASSWORD;
  return DELOITTE_QA_AUTOMATION_PASSWORD;
}

// AI Generated Code by Deloitte + Cursor (END)
