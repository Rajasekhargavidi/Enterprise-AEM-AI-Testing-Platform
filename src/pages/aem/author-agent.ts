// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

import { config } from '@config/index';
import {
  aemRetry,
  buildSelector,
  captureAuthorScreenshot,
  resolveFromSelectors,
  resolveLocator,
  scrollToLocator,
  waitForAemLoading,
  waitForEditorReady,
  waitForSuccessToast,
  type LocatorStrategy,
} from '@utils/aem/author-utils';
import { sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import { ComponentHandler, type InsertComponentOptions } from './component-handler';
import { DialogHandler, type DialogFillSpec } from './dialog-handler';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CreatePageOptions {
  /**
   * JCR path of the parent site node under which the new page is created.
   * Example: `/content/my-site/en`
   */
  sitePath: string;
  /** Human-readable page title. Shown in the wizard "Properties" step. */
  pageTitle: string;
  /**
   * URL-safe page name (slug). Auto-derived from `pageTitle` when omitted.
   */
  pageName?: string;
  /**
   * JCR path of the template to select in the wizard.
   * Example: `/conf/my-site/settings/wcm/templates/content-page`
   */
  templatePath: string;
  /** Override the AEM Author base URL for this operation. */
  baseUrl?: string;
}

export interface ComponentSpec {
  /**
   * Display title of the component as it appears in the component browser.
   * Example: `"Text"`, `"Image"`, `"Teaser"`
   */
  componentTitle: string;
  /**
   * Optional JCR resource type fragment used to disambiguate components that
   * share a display title.
   */
  resourceType?: string;
  /**
   * Optional JCR path of the parsys to insert into.
   * Example: `"/content/my-site/en/home/jcr:content/root/responsivegrid"`
   * When omitted the first available parsys placeholder is used.
   */
  parsysPath?: string;
  /** Fields to fill in the component's edit dialog. */
  dialogSpec?: DialogFillSpec;
}

export interface AuthoringFlowSpec {
  /** Options forwarded to `createPage`. */
  page: CreatePageOptions;
  /**
   * List of components to add and configure after the page is created and
   * opened in the editor. Processed in order.
   */
  components?: ComponentSpec[];
  /** When true, activates / quick-publishes the page after authoring. */
  publish?: boolean;
}

export interface AuthoringResult {
  pagePath: string;
  pageUrl: string;
  publishUrl?: string;
}

// ─── AEM Sites Console & Editor selectors ─────────────────────────────────────

const SEL = {
  /** Sites console breadcrumb / collection. */
  sitesCollection: buildSelector(
    '.foundation-collection',
    '.cq-siteadmin-admin-childpages',
    '#granite-collection',
  ),
  /** "Create" primary action button in the Sites console. */
  createBtn: buildSelector(
    'button.foundation-collection-action[data-action="CREATE"]',
    '[data-foundation-collection-action*="create"]',
    'a[href*="createpage"]',
    'button[title="Create"]',
    'coral-button[variant="primary"]',
  ),
  /** "Create Page" option in the Create dropdown menu. */
  createPageOption: buildSelector(
    'a[href*="createpage"]',
    '[role="menuitem"] span',
    'coral-anchorlist-item[value="page"]',
    '.coral-AnchorList-item a[href*="page"]',
  ),
  /** Template selector item in the Create Page wizard. */
  templateItem: buildSelector(
    '[data-type="template"]',
    '.foundation-wizard-step-template-item',
    'coral-list-item[data-id]',
    '.cq-template-thumbnail',
  ),
  /** "Next" button inside the wizard. */
  wizardNext: buildSelector(
    'button.foundation-wizard-control[data-foundation-wizard-control-action="next"]',
    'button[data-granite-wizard-step-action="next"]',
    'coral-button[variant="primary"]',
    'button[title="Next"]',
  ),
  /** "Create" (final) button in the wizard. */
  wizardCreate: buildSelector(
    'button.foundation-wizard-control[data-foundation-wizard-control-action="done"]',
    'button[data-granite-wizard-step-action="done"]',
    'coral-button[variant="primary"][type="submit"]',
    'button[title="Create"]',
  ),
  /** Page title input in wizard step 2. */
  wizardTitle: buildSelector(
    'input[name="./jcr:title"]',
    'input[name="pageName"]',
    'foundation-autocomplete input',
    '#page-title',
  ),
  /** Page name (slug) input in wizard step 2. */
  wizardName: buildSelector('input[name="pageName"]', 'input[name="./jcr:name"]', '#page-name'),
  /** "Open" button shown in the success dialog after page creation. */
  openCreatedPage: buildSelector(
    'a[href*="/editor.html"]',
    'coral-dialog[open] a[href*="editor"]',
    'button[data-action="open"]',
  ),
  /** Page editor toolbar wrapper (confirms editor has loaded). */
  editorToolbar: buildSelector(
    '#EditorToolbar',
    '.cq-siteadmin-admin-header',
    '.editor-GlobalBar',
    '#GlobalBar',
  ),
  /** "Page Information" menu button. */
  pageInfoBtn: buildSelector(
    'button#pageinfo-toggleable',
    'button[aria-label="Page Information"]',
    'button[title="Page Information"]',
    '.cq-siteadmin-admin-header-action[href*="pageinfo"]',
  ),
  /** "Publish Page" option in Page Information menu. */
  publishPageOption: buildSelector(
    '[data-granite-toggleable-control-src*="publish"]',
    'coral-list-item span',
    'a[href*="activatePage"]',
    'button[data-action*="publish"]',
  ),
  /** Confirm Publish dialog's primary button. */
  confirmPublishBtn: buildSelector(
    'coral-dialog[open] button.cq-dialog-submit',
    'coral-dialog[open] button[variant="primary"]',
  ),
  /** Sites console item row for a given page (identified by href). */
  siteItem: (name: string) =>
    buildSelector(
      `[data-foundation-collection-item-id*="${name}"]`,
      `td.foundation-collection-item-title a[href*="${name}"]`,
    ),
};

// ─── AuthorAgent ──────────────────────────────────────────────────────────────

/**
 * High-level orchestrator for AEM page authoring operations.
 *
 * Usage:
 * ```ts
 * const agent = new AuthorAgent(page, config.aem.author.baseUrl);
 * const { pagePath } = await agent.runAuthoringFlow({
 *   page: { sitePath: '/content/my-site/en', pageTitle: 'My Page', templatePath: '/conf/...' },
 *   components: [
 *     { componentTitle: 'Text', dialogSpec: { fields: [{ label: 'Text', value: '<p>Hello</p>' }] } },
 *   ],
 *   publish: true,
 * });
 * ```
 */
export class AuthorAgent {
  private readonly page: Page;
  private readonly baseUrl: string;
  private readonly log: Logger;
  private readonly componentHandler: ComponentHandler;
  private readonly dialogHandler: DialogHandler;

  constructor(page: Page, baseUrl?: string, log?: Logger) {
    this.page = page;
    this.baseUrl = baseUrl ?? config.aem.author.baseUrl;
    this.log = log ?? createLogger({ module: 'AuthorAgent' });
    this.componentHandler = new ComponentHandler(page, this.log);
    this.dialogHandler = new DialogHandler(page, this.log);
  }

  // ── Navigation ──────────────────────────────────────────────────────────────

  /** Navigates to the AEM Sites console at the given site path. */
  async gotoSitesConsole(sitePath: string): Promise<void> {
    const url = new URL(`/sites.html${sitePath}`, this.baseUrl).toString();
    this.log.info('Navigating to Sites console', { url });
    await this.page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: config.timeouts.navigation,
    });
    await waitForEditorReady(this.page);
    await expect(this.page.locator(SEL.sitesCollection).first()).toBeVisible({
      timeout: config.timeouts.navigation,
    });
  }

  // AI Generated Code by Deloitte + Cursor (BEGIN)
  /** Sites console rooted at Deloitte Ai Space (`config.aem.sites.aiSpaceParentPath`). */
  async gotoAiSpaceSitesConsole(): Promise<void> {
    await this.gotoSitesConsole(config.aem.sites.aiSpaceParentPath);
  }
  // AI Generated Code by Deloitte + Cursor (END)

  /** Navigates to the page editor for the given JCR page path. */
  async openPageInEditor(pagePath: string): Promise<void> {
    const url = new URL(`/editor.html${pagePath}.html`, this.baseUrl).toString();
    this.log.info('Opening page in editor', { url });
    await this.page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: config.timeouts.navigation,
    });
    await waitForEditorReady(this.page);
    await expect(this.page.locator(SEL.editorToolbar).first()).toBeVisible({
      timeout: config.timeouts.navigation,
    });
    await waitForAemLoading(this.page);
    this.log.info('Page editor ready', { pagePath });
  }

  // ── Page creation wizard ────────────────────────────────────────────────────

  /**
   * Runs the full "Create Page" wizard in the Sites console and returns the
   * JCR path of the newly created page.
   */
  async createPage(options: CreatePageOptions): Promise<string> {
    this.log.info('Starting Create Page wizard', {
      sitePath: options.sitePath,
      pageTitle: options.pageTitle,
      templatePath: options.templatePath,
    });

    await this.gotoSitesConsole(options.sitePath);
    await this.clickCreateAndSelectPage();
    await this.selectTemplate(options.templatePath);
    await this.advanceWizard(); // wizard step 1 → step 2
    const pageName = await this.fillPageProperties(options.pageTitle, options.pageName);
    await this.finishWizard();

    const pagePath = `${options.sitePath}/${pageName}`;
    this.log.info('Page created', { pagePath });
    return pagePath;
  }

  private async clickCreateAndSelectPage(): Promise<void> {
    await aemRetry(
      async () => {
        const createBtn = await resolveFromSelectors(
          this.page,
          [SEL.createBtn],
          'Sites console Create button',
        );
        await createBtn.click({ timeout: config.timeouts.action });
        await sleep(400);

        // Wait for the Create menu to open, then click "Create Page".
        const createPageStrategies: LocatorStrategy[] = [
          { label: 'create-page-link', selector: SEL.createPageOption },
          { label: 'menu-page-item', selector: '[role="menuitem"]:has-text("Page")' },
        ];
        const createPageItem = await resolveLocator(
          this.page,
          createPageStrategies,
          'Create Page menu item',
          { timeoutMs: 5_000 },
        );
        await createPageItem.click({ timeout: config.timeouts.action });
        await waitForAemLoading(this.page, 6_000);
        this.log.debug('Create Page wizard opened');
      },
      { description: 'clickCreateAndSelectPage', page: this.page, screenshotOnFail: true },
    );
  }

  /** Selects a template in wizard step 1. */
  private async selectTemplate(templatePath: string): Promise<void> {
    this.log.info('Selecting template', { templatePath });
    await aemRetry(
      async () => {
        // Try exact path attribute match first.
        const byPath = this.page.locator(`[data-id="${templatePath}"]`).first();
        let item: Locator;
        if ((await byPath.count()) > 0) {
          item = byPath;
        } else {
          // Fallback: match last segment of path as displayed title.
          const lastSegment = templatePath.split('/').pop() ?? templatePath;
          item = this.page
            .locator(SEL.templateItem)
            .filter({ hasText: new RegExp(lastSegment, 'i') })
            .first();
        }

        await scrollToLocator(item, this.log);
        await expect(item).toBeVisible({ timeout: config.timeouts.expect });
        await item.click({ timeout: config.timeouts.action });
        this.log.debug('Template selected');
      },
      { description: 'selectTemplate', page: this.page, screenshotOnFail: true },
    );
  }

  /** Clicks the wizard "Next" button and waits for the next step to load. */
  private async advanceWizard(): Promise<void> {
    const nextBtn = await resolveFromSelectors(this.page, [SEL.wizardNext], 'wizard Next button');
    await nextBtn.click({ timeout: config.timeouts.action });
    await waitForAemLoading(this.page, 5_000);
  }

  /**
   * Fills the page title and name in wizard step 2.
   * Returns the resolved page name (slug) actually used.
   */
  private async fillPageProperties(title: string, nameOverride?: string): Promise<string> {
    this.log.info('Filling page properties', { title, nameOverride });

    const titleInput = await resolveFromSelectors(
      this.page,
      [SEL.wizardTitle, 'input[name="./jcr:title"]', 'input[id*="title"]'],
      'page title input',
    );
    await titleInput.fill(title, { timeout: config.timeouts.action });
    await sleep(300); // allow name auto-population

    if (nameOverride) {
      const nameInput = this.page.locator(SEL.wizardName).first();
      const hasNameInput = await nameInput.isVisible({ timeout: 2_000 }).catch(() => false);
      if (hasNameInput) {
        await nameInput.fill(nameOverride, { timeout: config.timeouts.action });
      }
    }

    // Read back the resolved name (AEM auto-populates from title if no override).
    const nameInput = this.page.locator(SEL.wizardName).first();
    const resolvedName =
      (await nameInput.inputValue().catch(() => '')) ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    this.log.debug('Page properties filled', { title, resolvedName });
    return nameOverride ?? resolvedName;
  }

  /** Clicks the wizard final "Create" button and waits for confirmation. */
  private async finishWizard(): Promise<void> {
    const createBtn = await resolveFromSelectors(
      this.page,
      [SEL.wizardCreate],
      'wizard Create / Done button',
    );
    await createBtn.click({ timeout: config.timeouts.action });
    await waitForAemLoading(this.page, 8_000);

    // Some AEM versions show a success dialog with an "Open" button.
    const openBtn = this.page.locator(SEL.openCreatedPage).first();
    const showsOpen = await openBtn.isVisible({ timeout: 3_000 }).catch(() => false);
    if (showsOpen) {
      this.log.debug('Success dialog: dismissing without opening');
      await this.page.keyboard.press('Escape');
    }
  }

  // ── Component operations ────────────────────────────────────────────────────

  /**
   * Inserts a component into the page editor and optionally fills its dialog.
   * The page must already be open in the editor.
   */
  async addComponent(spec: ComponentSpec): Promise<void> {
    this.log.info('Adding component', { componentTitle: spec.componentTitle });

    const insertOptions: InsertComponentOptions = {
      componentTitle: spec.componentTitle,
      resourceType: spec.resourceType,
    };

    if (spec.parsysPath) {
      insertOptions.parsysLocator = this.page.locator(
        `[data-path="${spec.parsysPath}"], [data-type="Editable"][data-path="${spec.parsysPath}"]`,
      );
    }

    const newComponent = await this.componentHandler.insertComponent(insertOptions);

    if (spec.dialogSpec) {
      await this.componentHandler.configureComponent({
        componentLocator: newComponent,
        dialogSpec: spec.dialogSpec,
      });
    }

    this.log.info('Component added and configured', { componentTitle: spec.componentTitle });
  }

  // ── Page properties dialog ──────────────────────────────────────────────────

  /**
   * Opens the Page Properties dialog via the editor's "Page Information" menu
   * and fills the specified fields.
   */
  async editPageProperties(dialogSpec: DialogFillSpec): Promise<void> {
    await aemRetry(
      async () => {
        this.log.info('Opening Page Properties dialog');

        const pageInfoBtn = await resolveFromSelectors(
          this.page,
          [SEL.pageInfoBtn],
          'Page Information button',
        );
        await pageInfoBtn.click({ timeout: config.timeouts.action });
        await sleep(300);

        const openPropsStrategies: LocatorStrategy[] = [
          { label: 'open-properties-link', selector: 'coral-list-item a[href*="properties"]' },
          { label: 'open-properties-btn', selector: '[data-action*="properties"]' },
        ];
        const propsItem = await resolveLocator(
          this.page,
          openPropsStrategies,
          'Open Properties menu item',
          { timeoutMs: 4_000 },
        );
        await propsItem.click({ timeout: config.timeouts.action });
        await waitForAemLoading(this.page, 8_000);
        this.log.debug('Page Properties opened');
      },
      { description: 'openPageProperties', page: this.page, screenshotOnFail: true },
    );

    await this.dialogHandler.fill(dialogSpec);
    await this.dialogHandler.submit();
    await waitForAemLoading(this.page);
    this.log.info('Page Properties saved');
  }

  // ── Publish ─────────────────────────────────────────────────────────────────

  /**
   * Quick-publishes the current page via the Page Information → Publish Page flow.
   * The page must be open in the editor.
   */
  async publishPage(): Promise<void> {
    this.log.info('Publishing page');

    await aemRetry(
      async () => {
        const pageInfoBtn = await resolveFromSelectors(
          this.page,
          [SEL.pageInfoBtn],
          'Page Information button for publish',
        );
        await pageInfoBtn.click({ timeout: config.timeouts.action });
        await sleep(300);

        const publishStrategies: LocatorStrategy[] = [
          { label: 'publish-option', selector: SEL.publishPageOption },
          { label: 'publish-text', selector: 'coral-list-item:has-text("Publish Page")' },
          { label: 'activate-link', selector: 'a[href*="activatePage"]' },
        ];
        const publishItem = await resolveLocator(
          this.page,
          publishStrategies,
          'Publish Page menu item',
          { timeoutMs: 4_000 },
        );
        await publishItem.click({ timeout: config.timeouts.action });
        await sleep(400);

        // Handle optional confirmation dialog.
        const confirmBtn = this.page.locator(SEL.confirmPublishBtn).first();
        const showsConfirm = await confirmBtn.isVisible({ timeout: 2_000 }).catch(() => false);
        if (showsConfirm) {
          await confirmBtn.click({ timeout: config.timeouts.action });
        }

        await waitForSuccessToast(this.page, /publish/i, 15_000).catch(() =>
          this.log.warn('Publish toast not observed — page may still have published'),
        );
        await waitForAemLoading(this.page, 5_000);
        this.log.info('Page published');
      },
      { description: 'publishPage', page: this.page, screenshotOnFail: true },
    );
  }

  // ── Full authoring flow ─────────────────────────────────────────────────────

  /**
   * End-to-end authoring flow:
   * 1. Create the page via the Sites console wizard.
   * 2. Open the page in the editor.
   * 3. Add and configure each component in `spec.components`.
   * 4. Optionally publish.
   *
   * Returns an `AuthoringResult` with the page's JCR path and editor URL.
   */
  async runAuthoringFlow(spec: AuthoringFlowSpec, testInfo?: TestInfo): Promise<AuthoringResult> {
    this.log.info('Starting authoring flow', {
      sitePath: spec.page.sitePath,
      pageTitle: spec.page.pageTitle,
      componentCount: spec.components?.length ?? 0,
      publish: spec.publish,
    });

    // Step 1 – Create page.
    const pagePath = await this.createPage(spec.page);
    await captureAuthorScreenshot(this.page, 'after-create-page', testInfo);

    // Step 2 – Open in editor.
    await this.openPageInEditor(pagePath);
    await captureAuthorScreenshot(this.page, 'editor-ready', testInfo);

    // Step 3 – Add components.
    for (const componentSpec of spec.components ?? []) {
      await this.addComponent(componentSpec);
      await captureAuthorScreenshot(
        this.page,
        `after-add-${componentSpec.componentTitle.toLowerCase().replace(/\s+/g, '-')}`,
        testInfo,
      );
    }

    // Step 4 – Publish.
    if (spec.publish) {
      await this.publishPage();
      await captureAuthorScreenshot(this.page, 'after-publish', testInfo);
    }

    const pageUrl = new URL(`/editor.html${pagePath}.html`, this.baseUrl).toString();
    const publishUrl = spec.publish
      ? new URL(`${pagePath}.html`, config.aem.publish.baseUrl).toString()
      : undefined;

    const result: AuthoringResult = { pagePath, pageUrl, publishUrl };
    this.log.info('Authoring flow complete', { pagePath, pageUrl, publishUrl });
    return result;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  /** Exposed for external use in tests (e.g., asserting component count). */
  get componentHandlerRef(): ComponentHandler {
    return this.componentHandler;
  }

  /** Exposed for external use in tests (e.g., filling ad-hoc dialogs). */
  get dialogHandlerRef(): DialogHandler {
    return this.dialogHandler;
  }

  async captureScreenshot(name: string, testInfo?: TestInfo): Promise<string> {
    return captureAuthorScreenshot(this.page, `agent-${name}`, testInfo);
  }
}
// AI Generated Code by Deloitte + Cursor (END)
