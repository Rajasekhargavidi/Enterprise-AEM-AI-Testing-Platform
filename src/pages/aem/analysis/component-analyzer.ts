// AI Generated Code by Deloitte + Cursor (BEGIN)

import { waitForAemLoading, waitForDialogOpen } from '@utils/aem/author-utils';
import { createLogger, type Logger } from '@utils/logger';

import {
  SMART_FORM,
  VALIDATION_ERROR_SELECTORS,
  classifyFieldType,
  countControlKinds,
  isWrapperRequired,
  openDialogLocator,
  primaryControlLocator,
  readFieldDomHints,
  type FieldDomHints,
} from './smart-locators';

import type { FieldType } from '../dialog-handler';
import type { Frame, Locator, Page } from '@playwright/test';

/** Confidence scoring for heuristic classification. */
export type AnalysisConfidence = 'high' | 'medium' | 'low';

/** Structural classification when we cannot tightly map dialog to a blueprint. */
export type ComponentStructuralKind =
  | 'aem-touch-dialog'
  | 'foundation-form'
  | 'inline-panel'
  | 'unknown-shell';

/** Single detected field enriched for authoring + downstream AI payloads. */
export interface AnalyzedField {
  ordinal: number;
  fieldType: FieldType;
  required: boolean;
  domHints: FieldDomHints;
  /** Confidence in fieldType heuristic. Rich-text / multiplex cases may be medium. */
  fieldTypeConfidence: AnalysisConfidence;
  /** Whether any visible validation message is anchored near this wrapper. */
  hasVisibleError: boolean;
  /** Nearby error snippets (truncated strings). */
  fieldErrors: string[];
  locator: Locator;
  primaryControlLocator: Locator;
  /** Replay hint — primary control CSS relative to wrapper (approximate). */
  primaryControlLocatorHint: string;
}

/** Global outcome of inspecting the currently open authoring dialog(s). */
export interface ComponentAnalysisResult {
  analyzedAtIso: string;
  pageUrl: string;
  structuralKind: ComponentStructuralKind;
  /** Human heading / title when Coral exposes it inside the dialog chrome. */
  dialogTitle?: string;
  /** Inferred authoring resource/component identity (best-effort). */
  componentIdentity?: {
    displayName?: string;
    slingResourceTypeGuess?: string;
    formActionGuess?: string;
  };
  /** True when we could not locate standard Coral field wrappers. */
  unknownComponent: boolean;
  unknownReason?: string;
  fields: AnalyzedField[];
  /** Dialog-level validation / alert messages. */
  globalValidationErrors: string[];
  /** Count of fields with `fieldType === 'unknown'`. */
  unknownFieldCount: number;
  /** High-level confidence for the whole analysis. */
  overallConfidence: AnalysisConfidence;
}

export interface AnalyzeOptions {
  /** Root scope (open dialog, panel, or iframe content). Defaults to open `coral-dialog`. */
  root?: Locator;
  /** Wait for dialog before analysis. Default true when `root` is omitted. */
  waitForOpen?: boolean;
  /** Skip slow-loading wait (ms). */
  loadingTimeoutMs?: number;
}

/**
 * Walks an AEM Touch UI dialog (or compatible foundation form) and produces
 * structured metadata for dynamic automation and LLM consumption.
 */
export class AemComponentAnalyzer {
  private readonly page: Page;
  private readonly log: Logger;

  constructor(page: Page, log?: Logger) {
    this.page = page;
    this.log = log ?? createLogger({ module: 'AemComponentAnalyzer' });
  }

  /**
   * Analyzes the given root (or the currently open dialog on `page`).
   */
  async analyze(options: AnalyzeOptions = {}): Promise<ComponentAnalysisResult> {
    const analyzedAtIso = new Date().toISOString();
    const pageUrl = this.page.url();

    if (options.waitForOpen !== false && !options.root) {
      await waitForDialogOpen(this.page);
    }

    const root = options.root ?? openDialogLocator(this.page);
    await waitForAemLoading(this.page, options.loadingTimeoutMs ?? 5_000);

    const structuralKind = await this.detectStructuralKind(root);
    const dialogTitle = await this.readDialogTitle(root);
    const componentIdentity = await this.inferComponentIdentity(root);

    const wrappers = root.locator('.coral-Form-fieldwrapper');
    const wrapperCount = await wrappers.count();

    if (wrapperCount === 0) {
      const globalValidationErrors = await this.collectValidationMessages(root);
      this.log.warn('No Coral field wrappers found — treating as unknown component shell');
      return {
        analyzedAtIso,
        pageUrl,
        structuralKind,
        dialogTitle,
        componentIdentity,
        unknownComponent: true,
        unknownReason:
          'No elements matching `.coral-Form-fieldwrapper` — dialog may use custom markup, Classic UI shell, or a non-form overlay.',
        fields: [],
        globalValidationErrors,
        unknownFieldCount: 0,
        overallConfidence: 'low',
      };
    }

    const globalValidationErrors = await this.collectValidationMessages(root);

    const fields: AnalyzedField[] = [];

    for (let i = 0; i < wrapperCount; i++) {
      const wrapper = wrappers.nth(i);

      try {
        const domHints = await readFieldDomHints(wrapper);
        const counts = await countControlKinds(wrapper);
        const fieldType = classifyFieldType(counts);

        let fieldTypeConfidence: AnalysisConfidence =
          domHints.tagNames.includes('iframe') || counts.multifield > 0 || fieldType === 'rte'
            ? 'medium'
            : fieldType !== 'unknown'
              ? 'high'
              : 'low';

        if (domHints.placeholders.length > 1 && domHints.roles.includes('img')) {
          fieldTypeConfidence = 'medium';
        }

        const combinedRequired =
          (await isWrapperRequired(wrapper)) ||
          domHints.ariaRequiredFlags.some((x) => x.toLowerCase() === 'true');

        const fieldErrors = await this.collectFieldLevelErrors(wrapper);

        const hasVisibleError = fieldErrors.length > 0;

        const analyzed: AnalyzedField = {
          ordinal: i + 1,
          fieldType,
          required: combinedRequired,
          domHints,
          fieldTypeConfidence,
          hasVisibleError,
          fieldErrors,
          locator: wrapper,
          primaryControlLocator: primaryControlLocator(wrapper, fieldType),
          primaryControlLocatorHint: this.describePrimaryControlHint(fieldType),
        };

        fields.push(analyzed);
      } catch (error) {
        this.log.warn('Failed analyzing field wrapper', {
          ordinal: i + 1,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    const unknownFieldCount = fields.filter((f) => f.fieldType === 'unknown').length;
    const overallConfidence = this.computeOverallConfidence(
      fields,
      unknownFieldCount,
      wrapperCount,
    );

    return {
      analyzedAtIso,
      pageUrl,
      structuralKind,
      dialogTitle,
      componentIdentity,
      unknownComponent: false,
      fields,
      globalValidationErrors,
      unknownFieldCount,
      overallConfidence,
    };
  }

  private async detectStructuralKind(root: Locator): Promise<ComponentStructuralKind> {
    const tag = await root.evaluate((el) => el.tagName.toLowerCase()).catch(() => '');
    if (tag === 'coral-dialog' || (await root.locator('coral-dialog').count()) > 0) {
      return 'aem-touch-dialog';
    }
    if ((await root.locator('.foundation-form').count()) > 0) {
      return 'foundation-form';
    }
    if ((await root.locator('.coral-Form').count()) > 0) {
      return 'foundation-form';
    }
    return 'unknown-shell';
  }

  private async readDialogTitle(root: Locator): Promise<string | undefined> {
    const candidates = [
      'coral-dialog-header .coral-Heading',
      'coral-dialog-header h1',
      'coral-dialog-header h2',
      '.granite-dialog-title',
      '[slot="header"] .coral-Heading',
    ];
    for (const sel of candidates) {
      const text = (
        await root
          .locator(sel)
          .first()
          .textContent()
          .catch(() => null)
      )?.trim();
      if (text) return text.replace(/\s+/g, ' ');
    }
    return undefined;
  }

  private async inferComponentIdentity(
    root: Locator,
  ): Promise<ComponentAnalysisResult['componentIdentity']> {
    const formAction = await root
      .locator('form')
      .first()
      .getAttribute('action')
      .catch(() => null);
    const resourceTypeInput = await root
      .locator('input[name="./sling:resourceType"], input[name="sling:resourceType"]')
      .first()
      .getAttribute('value')
      .catch(() => null);

    const displayName = await this.readDialogTitle(root);

    return {
      displayName,
      slingResourceTypeGuess: resourceTypeInput ?? undefined,
      formActionGuess: formAction ?? undefined,
    };
  }

  private async collectValidationMessages(scope: Locator): Promise<string[]> {
    const messages: string[] = [];
    const nodes = scope.locator(VALIDATION_ERROR_SELECTORS);
    const n = await nodes.count();
    for (let i = 0; i < n; i++) {
      const text = (
        await nodes
          .nth(i)
          .innerText()
          .catch(() => '')
      )?.trim();
      if (text && text.length < 2_000) messages.push(text.replace(/\s+/g, ' '));
    }
    return [...new Set(messages)];
  }

  private async collectFieldLevelErrors(wrapper: Locator): Promise<string[]> {
    const out: string[] = [];
    const invalidControls = wrapper.locator(
      '.is-invalid, [invalid], coral-status[variant="error"], .coral-Form-fielderror, [role="alert"]',
    );
    const ic = await invalidControls.count();
    for (let i = 0; i < ic; i++) {
      const t = (
        await invalidControls
          .nth(i)
          .innerText()
          .catch(() => '')
      )?.trim();
      if (t) out.push(t.replace(/\s+/g, ' '));
    }
    return [...new Set(out)].slice(0, 15);
  }

  private describePrimaryControlHint(fieldType: FieldType): string {
    const map: Record<FieldType, string> = {
      text: SMART_FORM.textInput,
      textarea: SMART_FORM.textarea,
      dropdown: `${SMART_FORM.coralSelect}, ${SMART_FORM.nativeSelect}`,
      rte: SMART_FORM.rte,
      multifield: SMART_FORM.multifield,
      image: SMART_FORM.fileInput,
      checkbox: SMART_FORM.checkbox,
      toggle: SMART_FORM.toggle,
      datepicker: SMART_FORM.datepicker,
      pathbrowser: SMART_FORM.pathbrowser,
      tags: SMART_FORM.tagInput,
      unknown: 'input, textarea, select, [contenteditable="true"]',
    };
    return map[fieldType];
  }

  private computeOverallConfidence(
    fields: AnalyzedField[],
    unknownFieldCount: number,
    wrapperCount: number,
  ): AnalysisConfidence {
    if (wrapperCount === 0) return 'low';
    const ratioUnknown = unknownFieldCount / Math.max(wrapperCount, 1);
    if (ratioUnknown > 0.4) return 'low';
    if (fields.some((f) => f.fieldTypeConfidence === 'low')) return 'medium';
    if (ratioUnknown > 0) return 'medium';
    return 'high';
  }

  /**
   * Analyzes a field inside the page editor `ContentFrame` iframe when the
   * dialog is rendered there (less common in Touch UI, but supported).
   */
  async analyzeInEditorFrame(
    frame: Frame,
    options: Omit<AnalyzeOptions, 'root'> = {},
  ): Promise<ComponentAnalysisResult> {
    const root = frame.locator(SMART_FORM.dialogOpen).first();
    return this.analyze({ ...options, root, waitForOpen: false });
  }
}
// AI Generated Code by Deloitte + Cursor (END)
