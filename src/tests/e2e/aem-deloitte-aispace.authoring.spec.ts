// AI Generated Code by Deloitte + Cursor (BEGIN)

import { expect, test, type BrowserContext } from '@playwright/test';

import { config } from '@config/index';
import {
  assertAemPageTemplateConfigured,
  buildAiSpaceCreatePageOptions,
  runDeloitteAispaceFullLifecycle,
} from '@pages/aem';
import { AuthorAgent } from '@pages/aem/author-agent';
import { AemLoginPage } from '@pages/auth';
import { createAemAuthenticatedContext } from '@utils/auth';

function skipAispaceSmoke(): boolean {
  if (!config.aem.sites.defaultPageTemplatePath.trim()) return true;
  const author = process.env.AEM_AUTHOR_URL ?? config.aem.author.baseUrl ?? '';
  if (!author.trim() || /^https?:\/\/[a-z0-9.-]*\.example\.com\b/i.test(author)) return true;
  return false;
}

test.describe.configure({ retries: process.env.CI ? 1 : 0 });

test.describe('Deloitte AEM — Ai Space @deloitte-aem', () => {
  test('logs into Author via env secrets, opens Ai Space, creates page', async ({ page }) => {
    test.skip(
      skipAispaceSmoke(),
      'Populate .env.{qa|staging|prod} per .env.example: AEM_AUTHOR_* + AEM_PAGE_TEMPLATE_PATH (+ AEM_PUBLISH_URL).',
    );

    assertAemPageTemplateConfigured();

    await new AemLoginPage(page).login({
      environment: 'author',
      authStrategy: config.name === 'prod' && config.aem.prodAuth.useSso ? 'sso' : 'password',
    });

    const agent = new AuthorAgent(page, config.aem.author.baseUrl);
    await agent.gotoAiSpaceSitesConsole();

    const pagePath = await agent.createPage(buildAiSpaceCreatePageOptions());

    expect(pagePath).toContain(config.aem.sites.aiSpaceParentPath);
  });

  test('optional: Ai Space authoring + downstream validation gates', async ({ browser }) => {
    test.skip(skipAispaceSmoke(), 'Same env prerequisites as Ai Space smoke test.');
    test.skip(
      process.env.RUN_AEM_AI_SPACE_FULL_PIPELINE !== 'true',
      'Runs only when RUN_AEM_AI_SPACE_FULL_PIPELINE=true (hits publish + validations).',
    );

    assertAemPageTemplateConfigured();

    let context: BrowserContext | undefined;
    try {
      context = await createAemAuthenticatedContext(browser, { environment: 'author' });
      const page = await context.newPage();
      const artifacts = await runDeloitteAispaceFullLifecycle(page, undefined, {
        assumeAuthorSession: true,
      });
      expect(artifacts.publishUrl ?? '').toMatch(/^https?:\/\//);
    } finally {
      await context?.close();
    }
  });
});

// AI Generated Code by Deloitte + Cursor (END)
