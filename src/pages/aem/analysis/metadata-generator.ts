// AI Generated Code by Deloitte + Cursor (BEGIN)
import { faker } from '@faker-js/faker';

import type { FieldType } from '../dialog-handler';
import type {
  AnalysisConfidence,
  AnalyzedField,
  ComponentAnalysisResult,
} from './component-analyzer';

/** Strictly serializable fragment for prompts / MCP / tool JSON schema. */
export interface AiAriaFragment {
  labels: string[];
  describedBy: string[];
  requiredFlags: boolean | undefined;
}

/** One field distilled for LLMs and schema-driven tooling. */
export interface AiFriendlyFieldDescriptor {
  /** Stable id for cross-run correlation (deterministic slug from label). */
  id: string;
  ordinal: number;
  labelHuman: string;
  normalizedKey: string;
  detectedType: FieldType;
  unknownType: boolean;
  required: boolean;
  placeholders: string[];
  names: string[];
  ids: string[];
  aria: AiAriaFragment;
  hints: Record<string, string>;
  validationErrorsNearby: string[];
  confidence: AnalysisConfidence;
  /** Short natural-language cue for downstream agent planning. */
  suggestedInteraction: string;
  /** Lightweight sample value typed as JSON-friendly primitive / array. */
  sampleValuePreview: unknown;
}

/** Top-level AI-oriented digest emitted from analyzer output. */
export interface AiFriendlyComponentDigest {
  schemaVersion: 1;
  analyzedAtIso: string;
  pageUrl: string;
  structuralKind: ComponentAnalysisResult['structuralKind'];
  dialogTitle?: string;
  componentIdentity?: ComponentAnalysisResult['componentIdentity'];
  unknownComponentShell: boolean;
  unknownReason?: string;
  overallConfidence: AnalysisConfidence;
  mandatoryFieldKeys: string[];
  validationErrorsGlobal: string[];
  fields: AiFriendlyFieldDescriptor[];
  /** Narrative hints for agents when fields are ambiguous. */
  agentGuidance: string[];
}

export interface GeneratedFieldValue {
  label: string;
  value: unknown;
  type?: FieldType;
}

export interface GeneratedFillPayload {
  /** Values suitable for `DialogHandler.fill({ fields }).` mapping. */
  fields: GeneratedFieldValue[];
  /** AEM multifield scaffolding when detected — keyed by normalized field id. */
  multifieldSequences: Record<string, Record<string, unknown>[]>;
}

const SCHEMA_VERSION = 1 as const;

/**
 * Converts analyzer output into a JSON-serializable structure optimized for LLM prompts.
 */
export function toAiFriendlyMetadata(analysis: ComponentAnalysisResult): AiFriendlyComponentDigest {
  const fields = analysis.fields.map((f, idx) => toAiDescriptor(f, idx));
  const mandatoryFieldKeys = fields.filter((fd) => fd.required).map((fd) => fd.normalizedKey);
  const agentGuidance = buildAgentGuidance(analysis, fields);

  return {
    schemaVersion: SCHEMA_VERSION,
    analyzedAtIso: analysis.analyzedAtIso,
    pageUrl: analysis.pageUrl,
    structuralKind: analysis.structuralKind,
    dialogTitle: analysis.dialogTitle,
    componentIdentity: analysis.componentIdentity,
    unknownComponentShell: analysis.unknownComponent,
    unknownReason: analysis.unknownReason,
    overallConfidence: analysis.overallConfidence,
    mandatoryFieldKeys,
    validationErrorsGlobal: analysis.globalValidationErrors,
    fields,
    agentGuidance,
  };
}

/** JSON string optimized for prompting (deterministic field ordering). */
export function serializeAiFriendlyMetadata(
  analysis: ComponentAnalysisResult,
  pretty = true,
): string {
  const digest = toAiFriendlyMetadata(analysis);
  return pretty ? `${JSON.stringify(digest, null, 2)}\n` : `${JSON.stringify(digest)}\n`;
}

/**
 * Produces faker-backed defaults for mandatory fields plus optional fields when
 * `includeOptionalFields` is true. Unknown controls receive empty strings with
 * a guidance flag embedded in multifield scaffolding only.
 */
export function generateDynamicTestData(
  analysis: ComponentAnalysisResult,
  opts: { includeOptionalFields?: boolean; seed?: number } = {},
): GeneratedFillPayload {
  if (typeof opts.seed === 'number') {
    faker.seed(opts.seed);
  }

  const includeOptional = opts.includeOptionalFields ?? true;
  const fields: GeneratedFieldValue[] = [];
  const multifieldSequences: Record<string, Record<string, unknown>[]> = {};

  const candidates = analysis.fields.filter((f) => {
    if (f.required) return true;
    return includeOptional && f.fieldType !== 'unknown';
  });

  for (const f of candidates) {
    const key = normalizeFieldKey(f.domHints.labelText || `field_${f.ordinal}`, f.ordinal);

    switch (f.fieldType) {
      case 'rte':
        fields.push({
          label: extractPrimaryLabel(f),
          value: `<p>${faker.lorem.sentence()}</p>`,
          type: 'rte',
        });
        break;
      case 'text':
      case 'pathbrowser':
      case 'tags':
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.lorem.words({ min: 2, max: 5 }),
          type: f.fieldType,
        });
        break;
      case 'textarea':
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.lorem.paragraph(),
          type: 'textarea',
        });
        break;
      case 'dropdown':
        fields.push({
          label: extractPrimaryLabel(f),
          value: '__first__',
          type: 'dropdown',
        });
        break;
      case 'datepicker':
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.date.recent({ days: 30 }).toISOString().slice(0, 10),
          type: 'datepicker',
        });
        break;
      case 'checkbox':
      case 'toggle':
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.datatype.boolean({ probability: 0.5 }),
          type: f.fieldType,
        });
        break;
      case 'image':
        fields.push({
          label: extractPrimaryLabel(f),
          value: process.env.AEM_SAMPLE_IMAGE_PATH ?? '',
          type: 'image',
        });
        break;
      case 'multifield':
        multifieldSequences[key] = [{ value: faker.lorem.word() }];
        fields.push({
          label: extractPrimaryLabel(f),
          value: multifieldSequences[key],
          type: 'multifield',
        });
        break;
      case 'unknown':
        if (analysis.unknownComponent) break;
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.lorem.word(),
          type: undefined,
        });
        break;
      default:
        fields.push({
          label: extractPrimaryLabel(f),
          value: faker.lorem.sentence(),
          type: f.fieldType,
        });
    }
  }

  return { fields, multifieldSequences };
}

/** Summarizes unknown / low-confidence posture for callers. */
export function summarizeUnknownHandling(analysis: ComponentAnalysisResult): {
  isFullyKnown: boolean;
  recommendedNextSteps: string[];
} {
  const steps: string[] = [];

  if (analysis.unknownComponent) {
    steps.push(
      'Treat as custom dialog shell: inspect DOM manually or enable AI-assisted selector healing.',
    );
  }
  if (analysis.unknownFieldCount > 0) {
    steps.push(
      `Refine selectors for ${analysis.unknownFieldCount} unknown field wrapper(s); consider recording a blueprint JSON.`,
    );
  }
  if (analysis.globalValidationErrors.length > 0) {
    steps.push('Resolve existing validation messages before asserting success.');
  }

  const isFullyKnown =
    !analysis.unknownComponent &&
    analysis.unknownFieldCount === 0 &&
    analysis.overallConfidence === 'high';

  return {
    isFullyKnown,
    recommendedNextSteps: steps,
  };
}

// ─── Internals ─────────────────────────────────────────────────────────────────

function toAiDescriptor(f: AnalyzedField, ordinalIdx: number): AiFriendlyFieldDescriptor {
  const labelHuman = extractPrimaryLabel(f);
  const normalizedKey = normalizeFieldKey(labelHuman, f.ordinal);
  const unknownType = f.fieldType === 'unknown';

  const derivedSample = buildSamplePreview(f.fieldType, labelHuman);

  return {
    id: `${normalizedKey}_${ordinalIdx}`,
    ordinal: f.ordinal,
    labelHuman,
    normalizedKey,
    detectedType: f.fieldType,
    unknownType,
    required: f.required,
    placeholders: f.domHints.placeholders,
    names: f.domHints.names,
    ids: f.domHints.ids,
    aria: {
      labels: f.domHints.ariaLabels,
      describedBy: f.domHints.ariaDescribedBy,
      requiredFlags: f.domHints.ariaRequiredFlags.some((x) => x.toLowerCase() === 'true')
        ? true
        : f.domHints.ariaRequiredFlags.length > 0
          ? false
          : undefined,
    },
    hints: f.domHints.dataAttributes,
    validationErrorsNearby: f.fieldErrors,
    confidence: f.fieldTypeConfidence,
    suggestedInteraction: buildInteractionHint(f),
    sampleValuePreview: derivedSample,
  };
}

function extractPrimaryLabel(f: AnalyzedField): string {
  const fromDom = f.domHints.labelText?.replace(/\s+/g, ' ').trim();
  if (fromDom) return fromDom.replace(/\*+\s*$/, '').trim();
  const fromAria = f.domHints.ariaLabels[0];
  if (fromAria) return fromAria.trim();
  const fromPh = f.domHints.placeholders[0];
  if (fromPh) return fromPh;
  return `Field ${f.ordinal}`;
}

function normalizeFieldKey(label: string, ordinal: number): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return base || `field_${ordinal}`;
}

function buildSamplePreview(type: FieldType, label: string): unknown {
  switch (type) {
    case 'rte':
      return `<p>… sample for ${label} …</p>`;
    case 'dropdown':
      return '__first__';
    case 'checkbox':
    case 'toggle':
      return false;
    case 'multifield':
      return [{ nested: '…' }];
    case 'image':
      return '<absolute-path-to-fixture-image>';
    case 'unknown':
      return null;
    default:
      return `… text sample for ${label} …`;
  }
}

function buildInteractionHint(f: AnalyzedField): string {
  switch (f.fieldType) {
    case 'rte':
      return 'Use rich-text editor: focus contenteditable, clear, insertHTML or type.';
    case 'dropdown':
      return 'Open coral-select, pick item by visible label or use __first__ token.';
    case 'multifield':
      return 'Click multifield add, fill nested field wrappers per row.';
    case 'image':
      return 'Use setInputFiles on coral-fileupload input[type=file].';
    case 'unknown':
      return 'Unknown control — prefer recorded selector blueprint or AI healing.';
    default:
      return `Fill ${f.fieldType} control inside field wrapper #${f.ordinal}.`;
  }
}

function buildAgentGuidance(
  analysis: ComponentAnalysisResult,
  fields: AiFriendlyFieldDescriptor[],
): string[] {
  const g: string[] = [];

  if (analysis.unknownComponent) {
    g.push(
      'Component shell did not expose standard Coral field wrappers — escalate to human-in-the-loop review.',
    );
  }

  const low = fields.filter((f) => f.confidence === 'low' || f.unknownType);
  if (low.length > 0) {
    g.push(
      `${low.length} field(s) have low-confidence type guesses — validate against dialog XML or manual exploration.`,
    );
  }

  if (analysis.globalValidationErrors.length > 0) {
    g.push('Global validation errors present — reconcile before proceeding with publish.');
  }

  const req = fields.filter((f) => f.required);
  if (req.length === 0 && !analysis.unknownComponent) {
    g.push('No explicit mandatory markers detected — still verify AEM policy constraints.');
  }

  return g;
}
// AI Generated Code by Deloitte + Cursor (END)
