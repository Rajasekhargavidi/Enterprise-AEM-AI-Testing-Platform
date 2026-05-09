// AI Generated Code by Deloitte + Cursor (BEGIN)

import { config } from '@config/index';

import {
  runAemFullValidationFlow,
  type AemFullValidationFlowOptions,
  type AemLifecycleFlowArtifacts,
} from './aem-full-validation-flow';

import type { AuthoringFlowSpec, CreatePageOptions } from './author-agent';
import type { Page, TestInfo } from '@playwright/test';

/** Fail fast when no template configured for Create Page wizard. */
export function assertAemPageTemplateConfigured(): void {
  const pathTpl = config.aem.sites.defaultPageTemplatePath?.trim();
  if (!pathTpl) {
    throw new Error(
      '[AEM] Set AEM_PAGE_TEMPLATE_PATH (JCR path of Sites template used for Ai Space pages).',
    );
  }
}

/** Build Create Page wizard options for Deloitte Ai Space (env-driven paths). */
export function buildAiSpaceCreatePageOptions(
  overrides?: Partial<CreatePageOptions>,
): CreatePageOptions {
  assertAemPageTemplateConfigured();

  const s = config.aem.sites;
  const titleSuffix = process.env.RUN_ID ?? String(Date.now());

  const base: CreatePageOptions = {
    sitePath: s.aiSpaceParentPath,
    templatePath: s.defaultPageTemplatePath,
    pageTitle: `${s.automationPageTitle} ${titleSuffix}`,
  };
  return { ...base, ...overrides };
}

/** Default authoring spec: create root page under Ai Space, optional components. */
export function buildDefaultAiSpaceAuthoringSpec(
  overrides?: Partial<AuthoringFlowSpec>,
): AuthoringFlowSpec {
  return {
    page: buildAiSpaceCreatePageOptions(overrides?.page),
    components: overrides?.components,
    publish: overrides?.publish !== false,
  };
}

/**
 * Login → Ai Space authoring (create + publish by default) → full AEM validation pipeline
 * (publish render, SEO, analytics, accessibility, visual, reports).
 */
export async function runDeloitteAispaceFullLifecycle(
  page: Page,
  testInfo?: TestInfo,
  options?: Omit<AemFullValidationFlowOptions, 'authoring'> & {
    authoring?: Partial<AuthoringFlowSpec>;
  },
): Promise<AemLifecycleFlowArtifacts> {
  const { authoring: authoringOverrides, ...rest } = options ?? {};

  const flowOptions: AemFullValidationFlowOptions = {
    ...rest,
    authoring: buildDefaultAiSpaceAuthoringSpec(authoringOverrides),
  };

  return runAemFullValidationFlow(page, flowOptions, testInfo);
}

// AI Generated Code by Deloitte + Cursor (END)
