// AI Generated Code by Deloitte + Cursor (BEGIN)

import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import { config } from '@config/index';
import { AuthorAgent } from '@pages/aem/author-agent';
import {
  AEM_PRIORITY_TEMPLATE_DISPLAY_NAMES,
  priorityTemplateSlug,
} from '@pages/aem/data/aem-priority-templates';
import { createAemAuthenticatedContext } from '@utils/auth';

const TAGS = '@aem-priority-templates';

function suiteDisabled(): boolean {
  return process.env.RUN_AEM_PRIORITY_TEMPLATE_REGRESSION !== 'true';
}

function envNotReadyForAuthor(): boolean {
  const author = process.env.AEM_AUTHOR_URL ?? config.aem.author.baseUrl ?? '';
  if (!author.trim()) return true;
  if (/^https?:\/\/[a-z0-9.-]*\.example\.com\b/i.test(author)) return true;
  const siteRoot = config.aem.sites.aiSpaceParentPath?.trim();
  return !siteRoot;
}

/** Optional `AEM_REGRESSION_TEMPLATE` — slug from `priorityTemplateSlug()` (`home-page`, …). */
function filterMatches(templateDisplayName: string): boolean {
  const filter = process.env.AEM_REGRESSION_TEMPLATE?.trim();
  if (!filter) return true;
  return priorityTemplateSlug(templateDisplayName) === filter.toLowerCase();
}

const skipWholeSuite = suiteDisabled() || envNotReadyForAuthor();

const SKIP_SUITE_REASON =
  'Set RUN_AEM_PRIORITY_TEMPLATE_REGRESSION=true plus AEM_AUTHOR_URL / credentials / AEM_AI_SPACE_SITES_PATH (`priorityTemplateSlug` for AEM_REGRESSION_TEMPLATE). See `.env.example`.';

const SUITE_TITLE = `AEM priority templates (${TAGS})`;

test.describe.serial(SUITE_TITLE, () => {
  test.describe.configure({
    timeout: Number(process.env.AEM_PRIORITY_REGRESSION_SUITE_TIMEOUT_MS ?? 3_600_000),
    retries: 0,
  });

  let browserContext: BrowserContext | undefined;
  let sharedPage: Page | undefined;

  test.beforeAll(async ({ browser }) => {
    if (skipWholeSuite) {
      return;
    }

    browserContext = await createAemAuthenticatedContext(browser, { environment: 'author' });
    sharedPage = await browserContext.newPage();
  });

  test.afterAll(async () => {
    await sharedPage?.close().catch(() => undefined);
    await browserContext?.close().catch(() => undefined);
  });

  for (const templateTitle of AEM_PRIORITY_TEMPLATE_DISPLAY_NAMES) {
    test(`wizard creates page • ${priorityTemplateSlug(templateTitle)} • ${templateTitle}`, async () => {
      test.skip(skipWholeSuite, SKIP_SUITE_REASON);
      test.skip(!filterMatches(templateTitle));

      test.setTimeout(config.timeouts.default * 3);

      const agent = new AuthorAgent(sharedPage!, config.aem.author.baseUrl);

      const pagePath = await agent.createPage({
        sitePath: config.aem.sites.aiSpaceParentPath,
        templatePath: templateTitle,
        pageTitle: `Regression ${templateTitle} ${Date.now()}`,
      });

      expect(pagePath).toContain(config.aem.sites.aiSpaceParentPath);
    });
  }
});

// AI Generated Code by Deloitte + Cursor (END)
