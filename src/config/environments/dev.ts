// AI Generated Code by Deloitte + Cursor (BEGIN)
import type { EnvironmentConfig } from '../config.types';

export const devConfig: EnvironmentConfig = {
  name: 'dev',
  baseUrl: process.env.BASE_URL ?? 'https://dev.example.com',
  apiBaseUrl: process.env.API_BASE_URL ?? 'https://api.dev.example.com',
  timeouts: {
    default: 30_000,
    expect: 10_000,
    navigation: 45_000,
    action: 15_000,
  },
  retry: {
    maxRetries: 1,
    retryDelayMs: 1000,
  },
  features: {
    aiHealing: true,
    analyticsCapture: true,
    accessibilityChecks: true,
    visualRegression: true,
  },
};
// AI Generated Code by Deloitte + Cursor (END)
