// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import dotenv from 'dotenv';

import { devConfig } from './environments/dev';
import { prodConfig } from './environments/prod';
import { qaConfig } from './environments/qa';
import { stagingConfig } from './environments/staging';

import {
  DELOITTE_PROD_SSO_LOGIN_EMAIL,
  defaultAutomationEmail,
  defaultAutomationPassword,
} from './deloitte-automation-defaults';

import type { AppConfig, EnvironmentConfig, EnvironmentName } from './config.types';

const ENV: EnvironmentName = (process.env.NODE_ENV as EnvironmentName) || 'qa';

const AUTOM_EMAIL = defaultAutomationEmail(ENV);
/** Deloitte automation password default (undefined when prod — use SSO env or placeholders). */
const AUTOM_PASSWORD = defaultAutomationPassword(ENV);

const envFile = path.resolve(process.cwd(), `.env.${ENV}`);
dotenv.config({ path: envFile });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const ENV_REGISTRY: Record<EnvironmentName, EnvironmentConfig> = {
  dev: devConfig,
  qa: qaConfig,
  staging: stagingConfig,
  prod: prodConfig,
};

function loadEnvironmentConfig(env: EnvironmentName): EnvironmentConfig {
  const cfg = ENV_REGISTRY[env];
  if (!cfg) {
    throw new Error(
      `Unknown environment: "${env}". Expected one of: ${Object.keys(ENV_REGISTRY).join(', ')}`,
    );
  }
  return cfg;
}

function toBool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'y'].includes(value.toLowerCase());
}

function toInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toFloat(value: string | undefined, fallback: number): number {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** Ensures publish/author URLs always include a scheme (handles `www.example.com`). */
function withHttpScheme(raw: string): string {
  const t = raw.trim();
  if (!t) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function buildAppConfig(): AppConfig {
  const baseEnv = loadEnvironmentConfig(ENV);

  return {
    ...baseEnv,
    timeouts: {
      default: toInt(process.env.DEFAULT_TIMEOUT, baseEnv.timeouts.default),
      expect: toInt(process.env.EXPECT_TIMEOUT, baseEnv.timeouts.expect),
      navigation: toInt(process.env.NAVIGATION_TIMEOUT, baseEnv.timeouts.navigation),
      action: baseEnv.timeouts.action,
    },
    retry: {
      maxRetries: toInt(process.env.RETRIES, baseEnv.retry.maxRetries),
      retryDelayMs: baseEnv.retry.retryDelayMs,
    },
    users: {
      standard: {
        email: process.env.USER_EMAIL ?? AUTOM_EMAIL,
        password: process.env.USER_PASSWORD ?? AUTOM_PASSWORD ?? 'ChangeMe123!',
      },
      admin: {
        email: process.env.ADMIN_EMAIL ?? AUTOM_EMAIL,
        password: process.env.ADMIN_PASSWORD ?? AUTOM_PASSWORD ?? 'ChangeMe123!',
      },
    },
    // AI Generated Code by Deloitte + Cursor (BEGIN)
    aem: {
      author: {
        baseUrl: withHttpScheme(
          process.env.AEM_AUTHOR_URL ?? process.env.BASE_URL ?? baseEnv.baseUrl,
        ),
        credentials: {
          email:
            process.env.AEM_AUTHOR_USERNAME ??
            process.env.AEM_USERNAME ??
            process.env.USER_EMAIL ??
            AUTOM_EMAIL,
          password:
            process.env.AEM_AUTHOR_PASSWORD ??
            process.env.AEM_PASSWORD ??
            process.env.USER_PASSWORD ??
            AUTOM_PASSWORD ??
            '',
        },
        storageStatePath:
          process.env.AEM_AUTHOR_STORAGE_STATE ?? 'reports/.auth/aem-author.storageState.json',
      },
      publish: {
        baseUrl: withHttpScheme(
          process.env.AEM_PUBLISH_URL ?? process.env.BASE_URL ?? baseEnv.baseUrl,
        ),
        credentials: {
          email:
            process.env.AEM_PUBLISH_USERNAME ??
            process.env.AEM_USERNAME ??
            process.env.USER_EMAIL ??
            AUTOM_EMAIL,
          password:
            process.env.AEM_PUBLISH_PASSWORD ??
            process.env.AEM_PASSWORD ??
            process.env.USER_PASSWORD ??
            AUTOM_PASSWORD ??
            '',
        },
        storageStatePath:
          process.env.AEM_PUBLISH_STORAGE_STATE ?? 'reports/.auth/aem-publish.storageState.json',
      },
      sites: {
        aiSpaceParentPath: process.env.AEM_AI_SPACE_SITES_PATH ?? '/content/global/en/aispace', // Deloitte Ai Space Sites root (override via AEM_AI_SPACE_SITES_PATH if JCR differs)
        defaultPageTemplatePath: process.env.AEM_PAGE_TEMPLATE_PATH ?? '',
        automationPageTitle: process.env.AEM_AUTOMATION_PAGE_TITLE ?? 'Ai Space automation page',
      },
      prodAuth: {
        useSso: toBool(process.env.AEM_PROD_USE_SSO, ENV === 'prod'),
        ssoLoginId:
          process.env.AEM_PROD_SSO_LOGIN_ID?.trim() ||
          process.env.USER_EMAIL?.trim() ||
          process.env.AEM_AUTHOR_USERNAME?.trim() ||
          (ENV === 'prod' ? DELOITTE_PROD_SSO_LOGIN_EMAIL : ''),
      },
      deloittePreprodAccessTokenUrl:
        process.env.DELOITTE_PREPROD_ACCESS_TOKEN_URL?.trim() ?? '',
    },
    // AI Generated Code by Deloitte + Cursor (END)
    apiToken: process.env.API_TOKEN ?? '',
    ai: {
      apiKey: process.env.OPENAI_API_KEY ?? '',
      model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
      enabled: toBool(process.env.AI_HEALING_ENABLED, baseEnv.features.aiHealing),
    },
    analytics: {
      enabled: toBool(process.env.ANALYTICS_CAPTURE_ENABLED, baseEnv.features.analyticsCapture),
      endpointPattern: process.env.ANALYTICS_ENDPOINT_PATTERN ?? '**/collect/**',
    },
    visual: {
      threshold: toFloat(process.env.VISUAL_THRESHOLD, 0.2),
      updateSnapshots: toBool(process.env.UPDATE_SNAPSHOTS, false),
    },
    logging: {
      level: (process.env.LOG_LEVEL as AppConfig['logging']['level']) ?? 'info',
      toFile: toBool(process.env.LOG_TO_FILE, true),
    },
    execution: {
      // AI Generated Code by Deloitte + Cursor (BEGIN)
      headless: toBool(
        process.env.HEADLESS,
        baseEnv.defaultHeaded === true ? false : true,
      ),
      // AI Generated Code by Deloitte + Cursor (END)
      slowMo: toInt(process.env.SLOW_MO, 0),
      workers: toInt(process.env.WORKERS, 4),
    },
  };
}

export const config: AppConfig = buildAppConfig();

export type {
  AemEnvironmentConfig,
  AemEnvironmentType,
  AemProdAuthentication,
  AemSitesTargets,
  AppConfig,
  EnvironmentConfig,
  EnvironmentName,
  UserCredentials,
} from './config.types';
// AI Generated Code by Deloitte + Cursor (END)
