// AI Generated Code by Deloitte + Cursor (BEGIN)
import { expect, type Locator, type Page } from '@playwright/test';

import { config } from '@config/index';
import {
  aemRetry,
  buildSelector,
  captureAuthorScreenshot,
  resolveLocator,
  scrollToLocator,
  waitForAemLoading,
  waitForDialogOpen,
  type LocatorStrategy,
} from '@utils/aem/author-utils';
import { sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

import { DialogHandler, type DialogFillSpec } from './dialog-handler';

// ─── Selector constants ───────────────────────────────────────────────────────

const SEL = {
  /** Editable overlay covering a component on the page. */
  editable: buildSelector(
    '[data-type="Editable"]',
    '.cq-Editable-dom--container',
    '.cq-overlay',
    '[data-path][data-type]',
  ),
  /** Active component toolbar shown after clicking an editable. */
  toolbar: buildSelector(
    '.editorToolbar',
    '.cq-editable-toolbar',
    '[data-type="toolbar"]',
    'coral-popover[open].cq-editable-toolbar',
  ),
  /** Pencil / Edit icon inside the toolbar. */
  toolbarEdit: buildSelector(
    'button[data-action="EDIT"]',
    'button[title="Edit"]',
    'button[aria-label="Edit"]',
    'button[data-action*="edit"]',
  ),
  /** Configure icon (wrench) inside the toolbar. */
  toolbarConfigure: buildSelector(
    'button[data-action="CONFIGURE"]',
    'button[title="Configure"]',
    'button[aria-label="Configure"]',
  ),
  /** Delete icon inside the toolbar. */
  toolbarDelete: buildSelector(
    'button[data-action="DELETE"]',
    'button[title="Delete"]',
    'button[aria-label="Delete"]',
  ),
  /** Copy icon inside the toolbar. */
  toolbarCopy: buildSelector(
    'button[data-action="COPY"]',
    'button[title="Copy"]',
    'button[aria-label="Copy"]',
  ),
  /** "Insert component" ("+") button in the parsys placeholder. */
  insertComponentBtn: buildSelector(
    'button[data-action="INSERT"]',
    'button[title="Insert Component"]',
    'button[aria-label="Insert Component"]',
    '.new.section button',
    'coral-button[title="Insert Component"]',
  ),
  /** Component browser search input on the left rail. */
  componentSearch: buildSelector(
    'input[name="search"]',
    '.editor-Rail-drawer--componentBrowser input[type="search"]',
    '.editor-componentBrowser input[type="text"]',
  ),
  /** Individual item in the component browser list. */
  componentListItem: buildSelector(
    '[data-type="component-type"]',
    '.editor-ComponentBrowser-item',
    'coral-list-item.editor-ComponentBrowser-item',
  ),
  /** The parsys "New" placeholder (drop zone). */
  parsysPlaceholder: buildSelector('.new.section', '.parsys_drop', '[data-type="Editable"].new'),
  /** Confirm delete button in the confirmation dialog. */
  confirmDelete: buildSelector(
    'coral-dialog[open] button.cq-dialog-submit',
    'coral-dialog[open] button[variant="warning"]',
    'button.coral-Button--warning',
  ),
  /** Layout container / parsys that accepts dropped components. */
  parsys: buildSelector(
    '[data-type="Editable"][class*="parsys"]',
    '.parsys',
    '[data-path$="/jcr:content/root/responsivegrid"]',
  ),
};

// ─── Types ────────────────────────────────────────────────────────────────────

export interface InsertComponentOptions {
  /** Display title of the component as shown in the component browser. */
  componentTitle: string;
  /**
   * Locator of the specific parsys / container to insert into.
   * When omitted, the first available parsys placeholder is used.
   */
  parsysLocator?: Locator;
  /**
   * When the component title is ambiguous, provide a `resourceType` fragment
   * to narrow the selection (e.g., `"wcm/foundation/components/text"`).
   */
  resourceType?: string;
}

export interface ConfigureComponentOptions {
  /** Locator of the component's editable overlay. */
  componentLocator: Locator;
  /** Dialog fill spec forwarded to `DialogHandler.fill()`. */
  dialogSpec: DialogFillSpec;
}

// ─── ComponentHandler ─────────────────────────────────────────────────────────

export class ComponentHandler {
  private readonly page: Page;
  private readonly log: Logger;
  private readonly dialog: DialogHandler;

  constructor(page: Page, log?: Logger) {
    this.page = page;
    this.log = log ?? createLogger({ module: 'ComponentHandler' });
    this.dialog = new DialogHandler(page, this.log);
  }

  // ── Toolbar interaction ─────────────────────────────────────────────────────

  /**
   * Clicks an editable overlay to reveal the component toolbar.
   * Returns the toolbar locator for further interaction.
   */
  async selectComponent(componentLocator: Locator): Promise<Locator> {
    await scrollToLocator(componentLocator, this.log);
    this.log.info('Selecting component to reveal toolbar');

    await aemRetry(
      async () => {
        await componentLocator.click({ timeout: config.timeouts.action });
        const toolbar = this.page.locator(SEL.toolbar).first();
        await expect(toolbar).toBeVisible({ timeout: 4_000 });
      },
      { description: 'selectComponent', page: this.page, screenshotOnFail: true },
    );

    return this.page.locator(SEL.toolbar).first();
  }

  /**
   * Opens the edit / configure dialog for a component.
   * Returns the open dialog locator.
   */
  async openEditDialog(componentLocator: Locator): Promise<Locator> {
    await this.selectComponent(componentLocator);

    return aemRetry(
      async () => {
        this.log.info('Opening component edit dialog');

        // Try Edit, then Configure toolbar buttons.
        const editBtnStrategies: LocatorStrategy[] = [
          { label: 'toolbar-edit', selector: SEL.toolbarEdit },
          { label: 'toolbar-configure', selector: SEL.toolbarConfigure },
        ];
        const btn = await resolveLocator(this.page, editBtnStrategies, 'open edit dialog', {
          timeoutMs: 3_000,
          skipHealing: true,
        });
        await btn.click({ timeout: config.timeouts.action });
        return waitForDialogOpen(this.page);
      },
      { description: 'openEditDialog', page: this.page, screenshotOnFail: true },
    );
  }

  /**
   * Opens the edit dialog, fills it, and submits.
   */
  async configureComponent(options: ConfigureComponentOptions): Promise<void> {
    this.log.info('Configuring component');
    await this.openEditDialog(options.componentLocator);
    await this.dialog.fill(options.dialogSpec);
    await this.dialog.submit();
    await waitForAemLoading(this.page, 6_000);
    this.log.info('Component configured');
  }

  // ── Insert component ────────────────────────────────────────────────────────

  /**
   * Inserts a new component into a parsys.
   *
   * Flow:
   * 1. Click the parsys placeholder's "+" button.
   * 2. Wait for the component browser / insert dialog to open.
   * 3. Search for the component by title.
   * 4. Double-click the component to insert it.
   * 5. Return the locator of the newly added component's editable overlay.
   */
  async insertComponent(options: InsertComponentOptions): Promise<Locator> {
    return aemRetry(
      async (attempt) => {
        this.log.info('Inserting component', {
          componentTitle: options.componentTitle,
          attempt,
        });

        await this.openInsertComponentPanel(options.parsysLocator);
        await this.searchAndSelectComponentType(options.componentTitle, options.resourceType);
        await waitForAemLoading(this.page, 5_000);

        // The newly added component should be the last editable in the parsys.
        const parsys = options.parsysLocator ?? this.page.locator(SEL.parsys).first();
        const editables = parsys
          .locator(SEL.editable)
          .or(this.page.locator(`${SEL.editable}:last-of-type`));
        const newComponent = editables.last();
        await expect(newComponent).toBeVisible({ timeout: 8_000 });
        this.log.info('Component inserted', { componentTitle: options.componentTitle });
        return newComponent;
      },
      {
        description: `insertComponent(${options.componentTitle})`,
        page: this.page,
        screenshotOnFail: true,
      },
    );
  }

  private async openInsertComponentPanel(parsysLocator?: Locator): Promise<void> {
    const placeholder = parsysLocator
      ? parsysLocator.locator(SEL.parsysPlaceholder).first()
      : this.page.locator(SEL.parsysPlaceholder).first();

    await scrollToLocator(placeholder, this.log);
    // Hover to make the placeholder visible, then click the "+" button.
    await placeholder.hover({ timeout: config.timeouts.action });
    await sleep(200);

    const insertBtn = placeholder
      .locator(SEL.insertComponentBtn)
      .first()
      .or(this.page.locator(SEL.insertComponentBtn).first());
    await expect(insertBtn).toBeVisible({ timeout: 5_000 });
    await insertBtn.click({ timeout: config.timeouts.action });

    // Wait for the component browser / insert dialog.
    await this.waitForComponentBrowserOrDialog();
  }

  private async waitForComponentBrowserOrDialog(): Promise<void> {
    const browserStrategies: LocatorStrategy[] = [
      { label: 'rail-browser', selector: '.editor-Rail-drawer--componentBrowser' },
      { label: 'insert-dialog', selector: 'coral-dialog[open]' },
      { label: 'component-list', selector: SEL.componentListItem },
    ];

    for (const s of browserStrategies) {
      const el = this.page.locator(s.selector).first();
      const visible = await el.isVisible({ timeout: 3_000 }).catch(() => false);
      if (visible) {
        this.log.debug('Component browser ready', { via: s.label });
        return;
      }
    }
    this.log.warn('Component browser may not be fully open');
  }

  private async searchAndSelectComponentType(title: string, resourceType?: string): Promise<void> {
    // Search input (present in Touch UI left rail browser).
    const searchInput = this.page.locator(SEL.componentSearch).first();
    const hasSearch = await searchInput.isVisible({ timeout: 2_000 }).catch(() => false);

    if (hasSearch) {
      await searchInput.fill(title, { timeout: config.timeouts.action });
      await sleep(400); // debounce
    }

    // Build item filter: match by title text, optionally narrow by resourceType attr.
    let item = this.page
      .locator(SEL.componentListItem)
      .filter({ hasText: new RegExp(title, 'i') })
      .first();

    if (resourceType) {
      item = this.page
        .locator(`${SEL.componentListItem}[data-type]`)
        .filter({ hasText: new RegExp(title, 'i') })
        .first();
    }

    await expect(item).toBeVisible({ timeout: 8_000 });
    this.log.debug('Found component in browser', { title });

    // Double-click inserts the component.
    await item.dblclick({ timeout: config.timeouts.action });
  }

  // ── Delete / Copy ───────────────────────────────────────────────────────────

  /**
   * Deletes a component. Handles the confirmation dialog.
   */
  async deleteComponent(componentLocator: Locator): Promise<void> {
    await this.selectComponent(componentLocator);

    await aemRetry(
      async () => {
        const deleteBtn = this.page.locator(SEL.toolbarDelete).first();
        await expect(deleteBtn).toBeVisible({ timeout: 4_000 });
        await deleteBtn.click({ timeout: config.timeouts.action });

        // Some AEM versions show a confirmation overlay.
        const confirmBtn = this.page.locator(SEL.confirmDelete).first();
        const showsConfirm = await confirmBtn.isVisible({ timeout: 2_000 }).catch(() => false);
        if (showsConfirm) {
          await confirmBtn.click({ timeout: config.timeouts.action });
        }

        await waitForAemLoading(this.page, 5_000);
        await expect(componentLocator).not.toBeVisible({ timeout: 5_000 });
        this.log.info('Component deleted');
      },
      { description: 'deleteComponent', page: this.page, screenshotOnFail: true },
    );
  }

  /**
   * Copies a component (clicks the Copy toolbar button).
   */
  async copyComponent(componentLocator: Locator): Promise<void> {
    await this.selectComponent(componentLocator);
    const copyBtn = this.page.locator(SEL.toolbarCopy).first();
    await expect(copyBtn).toBeVisible({ timeout: 4_000 });
    await copyBtn.click({ timeout: config.timeouts.action });
    this.log.info('Component copied to clipboard');
  }

  // ── Utility accessors ───────────────────────────────────────────────────────

  /** Returns the `DialogHandler` for direct dialog operations. */
  get dialogHandler(): DialogHandler {
    return this.dialog;
  }

  /** Captures a screenshot for debugging. */
  async captureScreenshot(name: string): Promise<string> {
    return captureAuthorScreenshot(this.page, `component-${name}`);
  }
}
// AI Generated Code by Deloitte + Cursor (END)
