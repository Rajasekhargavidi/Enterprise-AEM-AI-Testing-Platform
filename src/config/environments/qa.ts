// AI Generated Code by Deloitte + Cursor (BEGIN)
import type { EnvironmentConfig } from '../config.types';

export const qaConfig: EnvironmentConfig = {
  name: 'qa',
  baseUrl: process.env.BASE_URL ?? 'https://wwwqa.deloitte.com',
  apiBaseUrl: process.env.API_BASE_URL ?? 'https://wwwqa.deloitte.com',
  timeouts: {
    default: 30_000,
    expect: 10_000,
    navigation: 45_000,
    action: 15_000,
  },
  retry: {
    maxRetries: 2,
    retryDelayMs: 1500,
  },
  features: {
    aiHealing: true,
    analyticsCapture: true,
    accessibilityChecks: true,
    visualRegression: true,
  },
};
// AI Generated Code by Deloitte + Cursor (END)
