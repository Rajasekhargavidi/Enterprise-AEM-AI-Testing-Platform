// AI Generated Code by Deloitte + Cursor (BEGIN)
import path from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { config } from '@config/index';
import {
  aemRetry,
  buildSelector,
  captureAuthorScreenshot,
  resolveFromSelectors,
  scrollToLocator,
  waitForAemLoading,
  waitForDialogClose,
  waitForDialogOpen,
} from '@utils/aem/author-utils';
import { retry, sleep } from '@utils/helpers';
import { createLogger, type Logger } from '@utils/logger';

// ─── Field type discriminated union ──────────────────────────────────────────

export type FieldType =
  | 'text'
  | 'textarea'
  | 'dropdown'
  | 'rte'
  | 'multifield'
  | 'image'
  | 'checkbox'
  | 'toggle'
  | 'datepicker'
  | 'pathbrowser'
  | 'tags'
  | 'unknown';

export interface DetectedField {
  type: FieldType;
  label: string;
  locator: Locator;
  required: boolean;
  name?: string;
}

export interface MultifieldItemSpec {
  /** Values keyed by inner field label or name. */
  [fieldLabel: string]: unknown;
}

export interface DialogFieldSpec {
  /** Label text exactly as it appears in the dialog (case-insensitive match). */
  label: string;
  value: unknown;
  /**
   * Override auto-detected field type when AEM's markup is non-standard.
   * Leave undefined to let DialogHandler auto-detect.
   */
  type?: FieldType;
}

export interface DialogFillSpec {
  /** Fields to fill, in the order they should be processed. */
  fields: DialogFieldSpec[];
  /**
   * When true, DialogHandler skips optional fields that have no matching
   * entry in `fields`. When false (default) it fills every required field
   * even if not listed in `fields`, using a safe generated default value.
   */
  skipOptional?: boolean;
  /** Active dialog tab label to switch to before filling (optional). */
  tab?: string;
}

// ─── Selector constants ───────────────────────────────────────────────────────

const SEL = {
  /** Open dialog root. */
  dialog: buildSelector(
    'coral-dialog[open]',
    '.coral-Dialog.is-open',
    '[role="dialog"][aria-hidden="false"]',
  ),
  /** All form field wrappers inside a dialog. */
  formItem: buildSelector(
    'coral-dialog[open] .coral-Form-fieldwrapper',
    'coral-dialog[open] .coral-Form--vertical .coral-Form-fieldwrapper',
    'coral-dialog[open] coral-panel[selected] .coral-Form-fieldwrapper',
  ),
  /** Field label. */
  label: buildSelector(
    'label.coral-Form-fieldlabel',
    'coral-dialog[open] label',
    '.coral-Form-fieldlabel',
  ),
  /** Text input (Coral 3). */
  textInput: buildSelector(
    'coral-textfield input[type="text"]',
    'coral-textfield input:not([type])',
    'input.coral-Form-field[type="text"]',
    'input[type="text"].coral3-Textfield',
  ),
  /** Textarea (Coral 3). */
  textarea: buildSelector(
    'coral-textarea textarea',
    'textarea.coral-Form-field',
    'textarea.coral3-Textfield',
  ),
  /** Coral Select dropdown. */
  coralSelect: buildSelector('coral-select', 'coral-Select'),
  /** Native HTML select inside a form wrapper. */
  nativeSelect: 'select.coral-Form-field',
  /** Coral Select item list (opened). */
  selectItem: buildSelector('coral-selectlist-item', 'coral-select-item'),
  /** RTE editable container. */
  rte: buildSelector(
    '.cq-RichText-editable[contenteditable="true"]',
    '[data-editor-type="richtext"] [contenteditable="true"]',
    '.cq-RichText .coral-RichText-editable',
  ),
  /** RTE toolbar wrapper. */
  rteToolbar: buildSelector(
    '.cq-RichText-Toolbar',
    '.rte-toolbar',
    '[role="toolbar"][aria-label*="Rich"]',
  ),
  /** Multifield container. */
  multifield: buildSelector('coral-multifield', '.coral-Multifield'),
  /** Multifield "Add" button. */
  multifieldAdd: buildSelector(
    'button[coral-multifield-add]',
    'button[is="coral-button"][coral-multifield-add]',
    'coral-multifield > button',
  ),
  /** Checkbox (Coral 3). */
  checkbox: buildSelector(
    'coral-checkbox input[type="checkbox"]',
    'input[type="checkbox"].coral3-Checkbox-input',
  ),
  /** Toggle. */
  toggle: buildSelector(
    'coral-toggle input[type="checkbox"]',
    'coral-switch input[type="checkbox"]',
  ),
  /** Datepicker trigger. */
  datepicker: buildSelector('coral-datepicker input', 'input[is="coral-datepicker"]'),
  /** Path browser / path picker. */
  pathbrowser: buildSelector(
    'foundation-autocomplete input[type="text"]',
    'coral-autocomplete input[type="text"]',
    '.coral-PathBrowser-input',
  ),
  /** Tag picker. */
  tagInput: buildSelector(
    'coral-taglist input',
    '.granite-pickerdialog-trigger',
    'foundation-autocomplete[pickersrc*="tagging"] input',
  ),
  /** File upload input. */
  fileInput: buildSelector(
    'coral-fileupload input[type="file"]',
    '.cq-FileUpload input[type="file"]',
    'input[type="file"].coral-FileUpload-input',
  ),
  /** Dialog OK / Submit / Done button. */
  dialogSubmit: buildSelector(
    'coral-dialog[open] button.cq-dialog-submit',
    'coral-dialog[open] button[variant="primary"][coral-close]',
    'coral-dialog[open] [is="coral-button"].cq-dialog-submit',
    'coral-dialog[open] button[type="submit"]',
  ),
  /** Dialog Cancel button. */
  dialogCancel: buildSelector(
    'coral-dialog[open] button.cq-dialog-cancel',
    'coral-dialog[open] button[variant="default"][coral-close]',
    'coral-dialog[open] [is="coral-button"].cq-dialog-cancel',
  ),
  /** Required field marker. */
  required: buildSelector(
    '[aria-required="true"]',
    '[required]',
    '.coral-Form-fieldlabel.is-required',
    'coral-textfield[required]',
    'coral-select[required]',
  ),
  /** Dialog tab list. */
  tab: buildSelector('coral-dialog[open] coral-tab', 'coral-dialog[open] [is="coral-tab"]'),
};

// ─── DialogHandler ────────────────────────────────────────────────────────────

export class DialogHandler {
  private readonly page: Page;
  private readonly log: Logger;

  constructor(page: Page, log?: Logger) {
    this.page = page;
    this.log = log ?? createLogger({ module: 'DialogHandler' });
  }

  // ── Dialog-level helpers ────────────────────────────────────────────────────

  /** Returns the currently open dialog locator. Throws if none is open. */
  async getDialog(): Promise<Locator> {
    return waitForDialogOpen(this.page);
  }

  /**
   * Switches to a named tab inside the open dialog.
   * No-op when there are no tabs or the tab is already active.
   */
  async switchTab(tabLabel: string): Promise<void> {
    const tab = this.page
      .locator(SEL.tab)
      .filter({ hasText: new RegExp(tabLabel, 'i') })
      .first();

    const count = await tab.count();
    if (count === 0) {
      this.log.debug('Tab not found, skipping switch', { tabLabel });
      return;
    }

    const selected = await tab.getAttribute('selected');
    if (selected !== null) {
      this.log.debug('Tab already active', { tabLabel });
      return;
    }

    this.log.info('Switching dialog tab', { tabLabel });
    await tab.click({ timeout: config.timeouts.action });
    await waitForAemLoading(this.page, 3_000);
  }

  // ── Field detection ─────────────────────────────────────────────────────────

  /**
   * Scans the open dialog and returns metadata for every detected field.
   */
  async detectFields(): Promise<DetectedField[]> {
    await waitForDialogOpen(this.page);
    const wrappers = this.page.locator(SEL.formItem);
    const count = await wrappers.count();
    this.log.debug('Detecting dialog fields', { count });

    const fields: DetectedField[] = [];
    for (let i = 0; i < count; i++) {
      const wrapper = wrappers.nth(i);
      const detected = await this.detectFieldInWrapper(wrapper);
      if (detected) fields.push(detected);
    }
    return fields;
  }

  /** Returns only required fields. */
  async detectRequiredFields(): Promise<DetectedField[]> {
    const all = await this.detectFields();
    return all.filter((f) => f.required);
  }

  private async detectFieldInWrapper(wrapper: Locator): Promise<DetectedField | null> {
    const labelEl = wrapper.locator(SEL.label).first();
    const labelText = (await labelEl.textContent().catch(() => ''))?.trim() ?? '';

    const required = await this.isRequired(wrapper);
    const name = await this.extractName(wrapper);
    const type = await this.detectFieldType(wrapper);

    return {
      type,
      label: labelText,
      locator: wrapper,
      required,
      name,
    };
  }

  private async detectFieldType(wrapper: Locator): Promise<FieldType> {
    if ((await wrapper.locator(SEL.multifield).count()) > 0) return 'multifield';
    if ((await wrapper.locator(SEL.rte).count()) > 0) return 'rte';
    if ((await wrapper.locator(SEL.coralSelect).count()) > 0) return 'dropdown';
    if ((await wrapper.locator(SEL.nativeSelect).count()) > 0) return 'dropdown';
    if ((await wrapper.locator(SEL.toggle).count()) > 0) return 'toggle';
    if ((await wrapper.locator(SEL.checkbox).count()) > 0) return 'checkbox';
    if ((await wrapper.locator(SEL.fileInput).count()) > 0) return 'image';
    if ((await wrapper.locator(SEL.datepicker).count()) > 0) return 'datepicker';
    if ((await wrapper.locator(SEL.tagInput).count()) > 0) return 'tags';
    if ((await wrapper.locator(SEL.pathbrowser).count()) > 0) return 'pathbrowser';
    if ((await wrapper.locator(SEL.textarea).count()) > 0) return 'textarea';
    if ((await wrapper.locator(SEL.textInput).count()) > 0) return 'text';
    return 'unknown';
  }

  private async isRequired(wrapper: Locator): Promise<boolean> {
    const attrEl = wrapper.locator(SEL.required).first();
    if ((await attrEl.count()) > 0) return true;

    const label = wrapper.locator(SEL.label).first();
    const text = (await label.textContent().catch(() => '')) ?? '';
    return text.includes('*') || text.toLowerCase().includes('required');
  }

  private async extractName(wrapper: Locator): Promise<string | undefined> {
    for (const sel of [SEL.textInput, SEL.textarea, SEL.nativeSelect, SEL.datepicker]) {
      const el = wrapper.locator(sel).first();
      if ((await el.count()) > 0) {
        const name = await el.getAttribute('name').catch(() => null);
        if (name) return name;
      }
    }
    return undefined;
  }

  // ── High-level fill orchestration ──────────────────────────────────────────

  /**
   * Fills the open dialog according to `spec`. Optionally auto-fills any
   * required fields not covered by `spec.fields` with generated defaults.
   */
  async fill(spec: DialogFillSpec): Promise<void> {
    await waitForDialogOpen(this.page);

    if (spec.tab) {
      await this.switchTab(spec.tab);
    }

    const allFields = await this.detectFields();
    this.log.info('Filling dialog', {
      fieldCount: spec.fields.length,
      detected: allFields.length,
    });

    for (const fieldSpec of spec.fields) {
      await this.fillByLabel(fieldSpec, allFields);
    }

    // Auto-fill required fields that were not covered by the caller.
    if (!spec.skipOptional) {
      const coveredLabels = new Set(spec.fields.map((f) => f.label.toLowerCase()));
      const required = allFields.filter(
        (f) => f.required && f.type !== 'unknown' && !coveredLabels.has(f.label.toLowerCase()),
      );
      for (const req of required) {
        this.log.info('Auto-filling uncovered required field', {
          label: req.label,
          type: req.type,
        });
        await this.fillDetected(req, this.generateDefault(req.type));
      }
    }
  }

  private async fillByLabel(spec: DialogFieldSpec, allFields: DetectedField[]): Promise<void> {
    const match = allFields.find((f) => f.label.toLowerCase() === spec.label.toLowerCase());

    if (!match) {
      this.log.warn('Dialog field not found by label — attempting direct label query', {
        label: spec.label,
      });
      // Fallback: find the input that follows a label with matching text
      const fallbackWrapper = this.page
        .locator(SEL.formItem)
        .filter({ hasText: new RegExp(spec.label, 'i') })
        .first();
      if ((await fallbackWrapper.count()) === 0) {
        this.log.error('Field not found', { label: spec.label });
        return;
      }
      const fallbackType = await this.detectFieldType(fallbackWrapper);
      await this.fillDetected(
        {
          type: spec.type ?? fallbackType,
          label: spec.label,
          locator: fallbackWrapper,
          required: false,
        },
        spec.value,
      );
      return;
    }

    await this.fillDetected({ ...match, type: spec.type ?? match.type }, spec.value);
  }

  private async fillDetected(field: DetectedField, value: unknown): Promise<void> {
    await scrollToLocator(field.locator, this.log);
    switch (field.type) {
      case 'text':
        await this.fillTextField(field.locator, String(value ?? ''));
        break;
      case 'textarea':
        await this.fillTextarea(field.locator, String(value ?? ''));
        break;
      case 'dropdown':
        await this.fillDropdown(field.locator, String(value ?? ''));
        break;
      case 'rte':
        await this.fillRte(field.locator, String(value ?? ''));
        break;
      case 'multifield':
        if (Array.isArray(value)) {
          for (const item of value as MultifieldItemSpec[]) {
            await this.addMultifieldItem(field.locator, item);
          }
        }
        break;
      case 'image':
        await this.uploadImage(field.locator, String(value ?? ''));
        break;
      case 'checkbox':
        await this.setCheckbox(field.locator, Boolean(value));
        break;
      case 'toggle':
        await this.setToggle(field.locator, Boolean(value));
        break;
      case 'datepicker':
        await this.fillDatePicker(field.locator, String(value ?? ''));
        break;
      case 'pathbrowser':
        await this.fillPathBrowser(field.locator, String(value ?? ''));
        break;
      case 'tags':
        await this.fillPathBrowser(field.locator, String(value ?? '')); // same autocomplete pattern
        break;
      default:
        this.log.warn('Unknown field type, skipping', { label: field.label });
    }
  }

  private generateDefault(type: FieldType): unknown {
    switch (type) {
      case 'text':
      case 'textarea':
        return 'Auto-generated value';
      case 'dropdown':
        return '__first__'; // special token → selects first option
      case 'rte':
        return '<p>Auto-generated content</p>';
      case 'checkbox':
      case 'toggle':
        return false;
      case 'datepicker':
        return new Date().toISOString().slice(0, 10);
      case 'pathbrowser':
      case 'tags':
        return '';
      default:
        return '';
    }
  }

  // ── Individual field fill methods ───────────────────────────────────────────

  /** Fills a `coral-textfield` or plain text input. */
  async fillTextField(wrapperOrLocator: Locator, value: string): Promise<void> {
    await aemRetry(
      async () => {
        const input = await resolveFromSelectors(
          this.page,
          [SEL.textInput, 'input[type="text"]'],
          'text input',
          { timeoutMs: 3_000, skipHealing: false },
        ).catch(() => wrapperOrLocator.locator('input').first());
        await input.fill(value, { timeout: config.timeouts.action });
        this.log.debug('Filled text field', { value });
      },
      { description: 'fillTextField', page: this.page, screenshotOnFail: false },
    );
  }

  /** Fills a `coral-textarea` or plain textarea. */
  async fillTextarea(wrapperOrLocator: Locator, value: string): Promise<void> {
    await aemRetry(
      async () => {
        const ta = wrapperOrLocator.locator(SEL.textarea).first();
        await ta.fill(value, { timeout: config.timeouts.action });
        this.log.debug('Filled textarea', { value: value.slice(0, 60) });
      },
      { description: 'fillTextarea', page: this.page },
    );
  }

  /**
   * Selects a value in a `coral-select` or native `<select>`.
   * Pass `'__first__'` to select the first non-placeholder option.
   */
  async fillDropdown(wrapper: Locator, value: string): Promise<void> {
    await aemRetry(
      async () => {
        // Try coral-select first.
        const coralSel = wrapper.locator(SEL.coralSelect).first();
        if ((await coralSel.count()) > 0) {
          await this.fillCoralSelect(coralSel, value);
          return;
        }
        // Fallback to native <select>.
        const nativeSel = wrapper.locator(SEL.nativeSelect).first();
        if ((await nativeSel.count()) > 0) {
          if (value === '__first__') {
            const firstOption = nativeSel.locator('option:not([disabled]):not([value=""])').first();
            const optVal = await firstOption.getAttribute('value');
            if (optVal) await nativeSel.selectOption(optVal);
          } else {
            await nativeSel.selectOption({ label: value });
          }
          this.log.debug('Selected native dropdown', { value });
        }
      },
      { description: 'fillDropdown', page: this.page, screenshotOnFail: true },
    );
  }

  private async fillCoralSelect(coralSelect: Locator, value: string): Promise<void> {
    // Open the dropdown by clicking the button / trigger.
    const trigger = coralSelect.locator('button').or(coralSelect).first();
    await trigger.click({ timeout: config.timeouts.action });
    await sleep(300); // wait for coral animation

    const list = this.page.locator(SEL.selectItem);
    await expect(list.first()).toBeVisible({ timeout: 5_000 });

    if (value === '__first__') {
      const firstEnabled = list.filter({ hasNot: this.page.locator('[disabled]') }).first();
      await firstEnabled.click({ timeout: config.timeouts.action });
    } else {
      const item = list.filter({ hasText: new RegExp(`^${value}$`, 'i') }).first();
      if ((await item.count()) === 0) {
        // partial match fallback
        await list
          .filter({ hasText: new RegExp(value, 'i') })
          .first()
          .click();
      } else {
        await item.click({ timeout: config.timeouts.action });
      }
    }
    await sleep(200);
    this.log.debug('Selected coral dropdown', { value });
  }

  /**
   * Sets content in a CKEditor / Coral RTE.
   * Supports plain text and basic HTML (e.g., `<p>...</p>`).
   */
  async fillRte(wrapper: Locator, htmlValue: string): Promise<void> {
    await aemRetry(
      async () => {
        const editable = wrapper.locator(SEL.rte).first();
        await editable.waitFor({ state: 'visible', timeout: config.timeouts.action });

        // Clear existing content then type.
        await editable.click({ timeout: config.timeouts.action });
        await this.page.keyboard.press('Control+A');
        await this.page.keyboard.press('Backspace');

        // Inject via execCommand so Coral RTE registers the change.
        await editable.evaluate((el, html) => {
          el.focus();
          document.execCommand('insertHTML', false, html);
        }, htmlValue);

        this.log.debug('Filled RTE', { charCount: htmlValue.length });
      },
      { description: 'fillRte', page: this.page, screenshotOnFail: true },
    );
  }

  /**
   * Adds one item to a `coral-multifield` and fills its inner fields.
   * `itemValues` maps inner field label (case-insensitive) to its value.
   */
  async addMultifieldItem(
    multifieldWrapper: Locator,
    itemValues: MultifieldItemSpec,
  ): Promise<void> {
    await aemRetry(
      async () => {
        const addBtn = multifieldWrapper.locator(SEL.multifieldAdd).first();
        await scrollToLocator(addBtn, this.log);
        await addBtn.click({ timeout: config.timeouts.action });
        await sleep(400);

        // The newly added row is the last item in the multifield.
        const items = multifieldWrapper.locator('coral-multifield-item, .coral-Multifield-item');
        const lastItem = items.last();
        await expect(lastItem).toBeVisible({ timeout: 5_000 });

        for (const [label, val] of Object.entries(itemValues)) {
          const innerWrapper = lastItem
            .locator('.coral-Form-fieldwrapper')
            .filter({ hasText: new RegExp(label, 'i') })
            .first();
          const innerType = await this.detectFieldType(innerWrapper);
          await this.fillDetected(
            { type: innerType, label, locator: innerWrapper, required: false },
            val,
          );
        }
        this.log.debug('Added multifield item', { keys: Object.keys(itemValues) });
      },
      { description: 'addMultifieldItem', page: this.page, screenshotOnFail: true },
    );
  }

  /**
   * Uploads an image/file via a `coral-fileupload` input.
   * `imagePath` must be an absolute path accessible to the browser process.
   */
  async uploadImage(wrapper: Locator, imagePath: string): Promise<void> {
    if (!imagePath) {
      this.log.warn('uploadImage called with empty path — skipping');
      return;
    }
    await aemRetry(
      async () => {
        const absPath = path.isAbsolute(imagePath)
          ? imagePath
          : path.resolve(process.cwd(), imagePath);
        const fileInput = wrapper.locator(SEL.fileInput).first();
        await fileInput.setInputFiles(absPath, { timeout: config.timeouts.action });
        await sleep(800); // allow upload preview to render
        this.log.debug('Uploaded image', { absPath });
      },
      { description: 'uploadImage', page: this.page, screenshotOnFail: true },
    );
  }

  /** Checks or unchecks a `coral-checkbox`. */
  async setCheckbox(wrapper: Locator, checked: boolean): Promise<void> {
    const cb = wrapper.locator(SEL.checkbox).first();
    const isChecked = await cb.isChecked().catch(() => false);
    if (isChecked !== checked) {
      await cb.setChecked(checked, { timeout: config.timeouts.action });
      this.log.debug('Set checkbox', { checked });
    }
  }

  /** Enables or disables a `coral-toggle`. */
  async setToggle(wrapper: Locator, enabled: boolean): Promise<void> {
    const tgl = wrapper.locator(SEL.toggle).first();
    const isChecked = await tgl.isChecked().catch(() => false);
    if (isChecked !== enabled) {
      await tgl.setChecked(enabled, { timeout: config.timeouts.action });
      this.log.debug('Set toggle', { enabled });
    }
  }

  /** Sets a date in a `coral-datepicker` input (ISO or locale format accepted). */
  async fillDatePicker(wrapper: Locator, dateValue: string): Promise<void> {
    await aemRetry(
      async () => {
        const input = wrapper.locator(SEL.datepicker).first();
        await input.fill(dateValue, { timeout: config.timeouts.action });
        await this.page.keyboard.press('Escape'); // close calendar popup
        this.log.debug('Filled datepicker', { dateValue });
      },
      { description: 'fillDatePicker', page: this.page },
    );
  }

  /** Types a path into a `foundation-autocomplete` path browser or tag input. */
  async fillPathBrowser(wrapper: Locator, value: string): Promise<void> {
    if (!value) return;
    await aemRetry(
      async () => {
        const input = wrapper.locator(SEL.pathbrowser).first();
        await input.fill(value, { timeout: config.timeouts.action });

        // Accept the first suggestion if a picker dropdown appears.
        const suggestion = this.page.locator('coral-list-item, coral-selectlist-item').first();
        const hasSuggestion = await suggestion.isVisible({ timeout: 2_000 }).catch(() => false);
        if (hasSuggestion) {
          await suggestion.click({ timeout: config.timeouts.action });
        } else {
          await this.page.keyboard.press('Enter');
        }
        this.log.debug('Filled path browser', { value });
      },
      { description: 'fillPathBrowser', page: this.page },
    );
  }

  // ── Submit / Cancel ─────────────────────────────────────────────────────────

  /** Clicks the dialog's primary submit / Done / OK button and waits for it to close. */
  async submit(): Promise<void> {
    await aemRetry(
      async () => {
        this.log.info('Submitting dialog');
        const btn = await retry(
          async () => {
            const b = this.page.locator(SEL.dialogSubmit).first();
            await expect(b).toBeEnabled({ timeout: config.timeouts.action });
            return b;
          },
          { maxAttempts: 3, delayMs: 500, description: 'wait for submit button enabled' },
        );
        await btn.click({ timeout: config.timeouts.action });
        await waitForDialogClose(this.page);
        await waitForAemLoading(this.page, 8_000);
        this.log.info('Dialog submitted');
      },
      { description: 'dialog submit', page: this.page, screenshotOnFail: true },
    );
  }

  /** Clicks the dialog cancel button. */
  async cancel(): Promise<void> {
    const btn = this.page.locator(SEL.dialogCancel).first();
    if ((await btn.count()) > 0) {
      await btn.click({ timeout: config.timeouts.action });
    } else {
      await this.page.keyboard.press('Escape');
    }
    await waitForDialogClose(this.page);
    this.log.info('Dialog cancelled');
  }

  /** Captures a screenshot and attaches it. Useful for debugging failed fills. */
  async captureDialogScreenshot(name: string): Promise<string> {
    return captureAuthorScreenshot(this.page, `dialog-${name}`);
  }
}
// AI Generated Code by Deloitte + Cursor (END)
