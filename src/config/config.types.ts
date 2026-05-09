// AI Generated Code by Deloitte + Cursor (BEGIN)
export type EnvironmentName = 'dev' | 'qa' | 'staging' | 'prod';

export interface TimeoutConfig {
  default: number;
  expect: number;
  navigation: number;
  action: number;
}

export interface RetryConfig {
  maxRetries: number;
  retryDelayMs: number;
}

export interface FeatureFlags {
  aiHealing: boolean;
  analyticsCapture: boolean;
  accessibilityChecks: boolean;
  visualRegression: boolean;
}

export interface EnvironmentConfig {
  name: EnvironmentName;
  baseUrl: string;
  apiBaseUrl: string;
  timeouts: TimeoutConfig;
  retry: RetryConfig;
  features: FeatureFlags;
  /**
   * When `HEADLESS` is **not** set in the environment, prefer a headed browser (`headless: false`).
   * Staging authoring/MFA flows often require a visible Chromium instance.
   */
  defaultHeaded?: boolean;
}

export interface UserCredentials {
  email: string;
  password: string;
}

// AI Generated Code by Deloitte + Cursor (BEGIN)
export type AemEnvironmentType = 'author' | 'publish';

export interface AemEnvironmentConfig {
  baseUrl: string;
  credentials: UserCredentials;
  storageStatePath: string;
}

/**
 * Deloitte AEM Sites console targets (env-driven). Used by AuthorAgent for
 * `global/en/AiSpace`-style authoring flows.
 */
export interface AemSitesTargets {
  /**
   * Path opened as `/sites.html{aiSpaceParentPath}` — typically the Ai Space folder
   * under Sites (example: `/content/global/en/aispace`).
   */
  aiSpaceParentPath: string;
  /**
   * JCR template path for the Create Page wizard (required for automation).
   * Example: `/conf/global/settings/wcm/templates/your-template`
   */
  defaultPageTemplatePath: string;
  /** Title used for automation-created pages unless overridden per test */
  automationPageTitle: string;
}

export interface AemProdAuthentication {
  /**
   * When true (usually `NODE_ENV=prod`), login prefers SSO-style navigation
   * using `ssoLoginId` instead of AEM local password-only auth.
   */
  useSso: boolean;
  /** Corporate Adobe / IMS identifier (typically email); never commit real values */
  ssoLoginId: string;
}
// AI Generated Code by Deloitte + Cursor (END)

export interface AppConfig extends EnvironmentConfig {
  users: {
    standard: UserCredentials;
    admin: UserCredentials;
  };
  // AI Generated Code by Deloitte + Cursor (BEGIN)
  aem: {
    author: AemEnvironmentConfig;
    publish: AemEnvironmentConfig;
    sites: AemSitesTargets;
    prodAuth: AemProdAuthentication;
    /**
     * Full Deloitte preprod cookie grant URL (`*.deloitte.com`, ~30 days). When non-empty,
     * automation navigates here before AEM author/login contexts and again before publish validation.
     * Set `DELOITTE_PREPROD_ACCESS_TOKEN_URL` in `.env.*` — do not commit `accessCode` values.
     */
    deloittePreprodAccessTokenUrl: string;
  };
  // AI Generated Code by Deloitte + Cursor (END)
  apiToken: string;
  ai: {
    apiKey: string;
    model: string;
    enabled: boolean;
  };
  analytics: {
    enabled: boolean;
    endpointPattern: string;
  };
  visual: {
    threshold: number;
    updateSnapshots: boolean;
  };
  logging: {
    level: 'error' | 'warn' | 'info' | 'http' | 'verbose' | 'debug' | 'silly';
    toFile: boolean;
  };
  execution: {
    headless: boolean;
    slowMo: number;
    workers: number;
  };
}
// AI Generated Code by Deloitte + Cursor (END)
