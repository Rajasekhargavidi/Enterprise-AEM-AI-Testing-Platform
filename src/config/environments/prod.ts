// AI Generated Code by Deloitte + Cursor (BEGIN)
import type { EnvironmentConfig } from '../config.types';

export const prodConfig: EnvironmentConfig = {
  name: 'prod',
  baseUrl: process.env.BASE_URL ?? 'https://www.deloitte.com',
  apiBaseUrl: process.env.API_BASE_URL ?? 'https://www.deloitte.com',
  timeouts: {
    default: 60_000,
    expect: 20_000,
    navigation: 90_000,
    action: 30_000,
  },
  retry: {
    maxRetries: 3,
    retryDelayMs: 3000,
  },
  features: {
    aiHealing: false,
    analyticsCapture: true,
    accessibilityChecks: false,
    visualRegression: false,
  },
};
// AI Generated Code by Deloitte + Cursor (END)
