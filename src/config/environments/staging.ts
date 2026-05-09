// AI Generated Code by Deloitte + Cursor (BEGIN)
import type { EnvironmentConfig } from '../config.types';

export const stagingConfig: EnvironmentConfig = {
  name: 'staging',
  baseUrl: process.env.BASE_URL ?? 'https://wwwstage.deloitte.com',
  apiBaseUrl: process.env.API_BASE_URL ?? 'https://wwwstage.deloitte.com',
  timeouts: {
    default: 45_000,
    expect: 15_000,
    navigation: 60_000,
    action: 20_000,
  },
  retry: {
    maxRetries: 2,
    retryDelayMs: 2000,
  },
  features: {
    aiHealing: false,
    analyticsCapture: true,
    accessibilityChecks: true,
    visualRegression: true,
  },
  /** Staging authoring often needs SSO/MFA observation — headed when `HEADLESS` is unset. */
  defaultHeaded: true,
};
// AI Generated Code by Deloitte + Cursor (END)
