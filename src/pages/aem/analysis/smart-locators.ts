// AI Generated Code by Deloitte + Cursor (BEGIN)
import type { FieldType } from '../dialog-handler';
import type { Locator, Page } from '@playwright/test';
import type { LocatorStrategy } from '@utils/aem/author-utils';

/**
 * CSS selectors for Coral / Granite form structure. Kept in one place so
 * `ComponentAnalyzer` and authoring flows stay aligned.
 */
export const SMART_FORM = {
  dialogOpen: 'coral-dialog[open], .coral-Dialog.is-open, [role="dialog"][aria-hidden="false"]',
  fieldWrapper:
    'coral-dialog[open] .coral-Form-fieldwrapper, coral-dialog[open] .coral-Form--vertical .coral-Form-fieldwrapper',
  label: 'label.coral-Form-fieldlabel, label',
  multifield: 'coral-multifield, .coral-Multifield',
  rte: '.cq-RichText-editable[contenteditable="true"], [data-editor-type="richtext"] [contenteditable="true"]',
  coralSelect: 'coral-select, coral-Select',
  nativeSelect: 'select.coral-Form-field, select',
  toggle: 'coral-toggle input[type="checkbox"], coral-switch input[type="checkbox"]',
  checkbox: 'coral-checkbox input[type="checkbox"], input[type="checkbox"].coral3-Checkbox-input',
  fileInput: 'coral-fileupload input[type="file"], input[type="file"].coral-FileUpload-input',
  datepicker: 'coral-datepicker input, input[is="coral-datepicker"]',
  tagInput: 'coral-taglist input, foundation-autocomplete[pickersrc*="tagging"] input',
  pathbrowser:
    'foundation-autocomplete input[type="text"], coral-autocomplete input[type="text"], .coral-PathBrowser-input',
  textarea: 'coral-textarea textarea, textarea.coral-Form-field',
  textInput:
    'coral-textfield input[type="text"], coral-textfield input:not([type]), input[type="text"].coral3-Textfield',
  requiredMarker: '[aria-required="true"], [required], .coral-Form-fieldlabel.is-required',
} as const;

export const VALIDATION_ERROR_SELECTORS = [
  '[role="alert"]',
  '.coral-Form-fielderror',
  '.foundation-field-error',
  '.coral-Invalid',
  '.is-invalid',
  'coral-status[variant="error"]',
  '.coral-Alert--error',
].join(', ');

/** DOM snapshot for a single field wrapper (serializable, no Locators). */
export interface FieldDomHints {
  labelText: string;
  labelFor?: string;
  placeholders: string[];
  names: string[];
  ids: string[];
  ariaLabels: string[];
  ariaDescribedBy: string[];
  ariaRequiredFlags: string[];
  roles: string[];
  contentEditable: boolean;
  tagNames: string[];
  dataAttributes: Record<string, string>;
}

/**
 * Reads label text, `for` attribute, placeholders, `name`/`id`, and common ARIA
 * attributes from the first meaningful control(s) inside a field wrapper.
 */
export async function readFieldDomHints(wrapper: Locator): Promise<FieldDomHints> {
  const evalFn = (el: HTMLElement): FieldDomHints => {
    const labelEl = el.querySelector<HTMLLabelElement>('label.coral-Form-fieldlabel, label');
    const labelText = labelEl?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const labelFor = labelEl?.htmlFor || labelEl?.getAttribute('for') || undefined;

    const controls = el.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLElement
    >(
      'input, textarea, select, [contenteditable="true"], coral-select, coral-textfield, coral-textarea',
    );

    const placeholders: string[] = [];
    const names: string[] = [];
    const ids: string[] = [];
    const ariaLabels: string[] = [];
    const ariaDescribedBy: string[] = [];
    const ariaRequiredFlags: string[] = [];
    const roles: string[] = [];
    const tagNames: string[] = [];
    let contentEditable = false;
    const dataAttributes: Record<string, string> = {};

    controls.forEach((node) => {
      const tag = node.tagName.toLowerCase();
      tagNames.push(tag);

      if ('placeholder' in node && (node as HTMLInputElement).placeholder) {
        placeholders.push((node as HTMLInputElement).placeholder);
      }
      if ('name' in node && (node as HTMLInputElement).name) {
        names.push((node as HTMLInputElement).name);
      }
      if (node.id) ids.push(node.id);

      const al = node.getAttribute('aria-label');
      if (al) ariaLabels.push(al);
      const ad = node.getAttribute('aria-describedby');
      if (ad) ariaDescribedBy.push(ad);
      const ar = node.getAttribute('aria-required');
      if (ar) ariaRequiredFlags.push(ar);
      const role = node.getAttribute('role');
      if (role) roles.push(role);

      if (node.getAttribute('contenteditable') === 'true') contentEditable = true;

      for (const attr of Array.from(node.attributes)) {
        if (attr.name.startsWith('data-')) {
          dataAttributes[attr.name] = attr.value;
        }
      }
    });

    return {
      labelText,
      labelFor,
      placeholders: [...new Set(placeholders)],
      names: [...new Set(names)],
      ids: [...new Set(ids)],
      ariaLabels: [...new Set(ariaLabels)],
      ariaDescribedBy: [...new Set(ariaDescribedBy)],
      ariaRequiredFlags: [...new Set(ariaRequiredFlags)],
      roles: [...new Set(roles)],
      tagNames: [...new Set(tagNames)],
      contentEditable,
      dataAttributes,
    };
  };

  return wrapper.evaluate(evalFn);
}

/**
 * Counts control kinds inside a wrapper to drive `classifyFieldType`.
 */
export async function countControlKinds(wrapper: Locator): Promise<Record<string, number>> {
  const keys = [
    'multifield',
    'rte',
    'coralSelect',
    'nativeSelect',
    'toggle',
    'checkbox',
    'fileInput',
    'datepicker',
    'tagInput',
    'pathbrowser',
    'textarea',
    'textInput',
  ] as const;

  const out: Record<string, number> = {};
  for (const k of keys) {
    out[k] = await wrapper.locator(SMART_FORM[k]).count();
  }
  return out;
}

/**
 * Maps DOM counts to a `FieldType`, mirroring `DialogHandler` precedence.
 */
export function classifyFieldType(counts: Record<string, number>): FieldType {
  if (counts.multifield > 0) return 'multifield';
  if (counts.rte > 0) return 'rte';
  if (counts.coralSelect > 0 || counts.nativeSelect > 0) return 'dropdown';
  if (counts.toggle > 0) return 'toggle';
  if (counts.checkbox > 0) return 'checkbox';
  if (counts.fileInput > 0) return 'image';
  if (counts.datepicker > 0) return 'datepicker';
  if (counts.tagInput > 0) return 'tags';
  if (counts.pathbrowser > 0) return 'pathbrowser';
  if (counts.textarea > 0) return 'textarea';
  if (counts.textInput > 0) return 'text';
  return 'unknown';
}

/**
 * Returns true if the wrapper or its label indicates a mandatory field.
 */
export async function isWrapperRequired(wrapper: Locator): Promise<boolean> {
  if ((await wrapper.locator(SMART_FORM.requiredMarker).count()) > 0) return true;
  const label = wrapper.locator(SMART_FORM.label).first();
  const text = (await label.textContent().catch(() => '')) ?? '';
  return text.includes('*') || /\brequired\b/i.test(text);
}

/** All field wrappers under the open AEM dialog on the active page. */
export function dialogFieldWrappers(dialog: Locator): Locator {
  return dialog.locator('.coral-Form-fieldwrapper');
}

/** Field wrapper containing text — best-effort when label markup is unconventional. */
export function fieldWrapperByLabel(dialog: Locator, label: string): Locator {
  return dialog.locator('.coral-Form-fieldwrapper').filter({ hasText: label });
}

/**
 * Optional string-selector strategies — prefer `fieldWrapperByLabel` when chaining
 * programmatically. XPath remains useful for resolver-based AI healing pipelines.
 */
export function strategiesForFieldLabel(label: string): LocatorStrategy[] {
  const safe = label.replace(/"/g, '\\"').replace(/\n|\r/g, ' ');
  return [
    {
      label: 'xpath-label-fieldwrapper',
      selector: `xpath=//label[contains(normalize-space(.), "${safe}")]/ancestor::*[contains(concat(' ',normalize-space(@class),' '),' coral-Form-fieldwrapper ')][1]`,
    },
  ];
}

/**
 * Resolves the primary interactive control inside a wrapper (for assertions / healing hints).
 */
export function primaryControlLocator(wrapper: Locator, fieldType: FieldType): Locator {
  const order: Record<FieldType, string[]> = {
    multifield: [SMART_FORM.multifield],
    rte: [SMART_FORM.rte],
    dropdown: [SMART_FORM.coralSelect, SMART_FORM.nativeSelect],
    toggle: [SMART_FORM.toggle],
    checkbox: [SMART_FORM.checkbox],
    image: [SMART_FORM.fileInput],
    datepicker: [SMART_FORM.datepicker],
    tags: [SMART_FORM.tagInput],
    pathbrowser: [SMART_FORM.pathbrowser],
    textarea: [SMART_FORM.textarea],
    text: [SMART_FORM.textInput],
    unknown: [
      SMART_FORM.textInput,
      SMART_FORM.textarea,
      SMART_FORM.coralSelect,
      SMART_FORM.rte,
      'input',
      'textarea',
    ],
  };
  const chain = order[fieldType] ?? order.unknown;
  return wrapper.locator(chain.join(', ')).first();
}

/** Locator for the open AEM / Coral dialog. */
export function openDialogLocator(page: Page): Locator {
  return page.locator(SMART_FORM.dialogOpen).first();
}
// AI Generated Code by Deloitte + Cursor (END)
