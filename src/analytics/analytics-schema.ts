// AI Generated Code by Deloitte + Cursor (BEGIN)

import { z, type SafeParseReturnType } from 'zod';

/** Flat beacon / query-map used by Adobe validators (strings only for consistent matching). */
export type AdobeParamMap = Record<string, string>;

/** Baseline AA-style telemetry object (supports extra keys). */
export const adobeBeaconLooseSchema = z
  .object({
    pageName: z.string().optional(),
    pageURL: z.string().optional(),
    g: z.string().optional(),
    channel: z.string().optional(),
    events: z.string().optional(),
    pe: z.string().optional(),
    pev2: z.string().optional(),
    cpe: z.string().optional(),
  })
  .passthrough();

/** Heuristic Adobe page-load beacon — no explicit link-tracking “pe”. */
export const adobePageLoadBeaconSchema = adobeBeaconLooseSchema.superRefine((val, ctx) => {
  if (val.pe && String(val.pe).length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Expected page load beacon without link tracking pulse (pe=${val.pe})`,
    });
  }
});

/** Custom link / exit / download pulses often include `pe` + contextual `pev2`. */
export const adobeCtaPulseSchema = adobeBeaconLooseSchema
  .extend({
    pe: z.string().min(1, 'Adobe link tracking pulse (pe) is required for CTA validation'),
    pev2: z.string().optional(),
  })
  .passthrough();

/** AEM / Alloy edge style batch — events array with xdm payloads. */
export const adobeExperienceEdgeEnvelopeSchema = z
  .object({
    events: z
      .array(
        z
          .object({
            xdm: z.record(z.unknown()),
          })
          .passthrough(),
      )
      .min(1),
  })
  .passthrough();

/** GTM-adjacent dataLayer push shapes. */
export const dataLayerGa4LikeSchema = z
  .object({
    event: z.string(),
  })
  .passthrough();

export const dataLayerAdObjectSchema = z
  .object({
    /** Allow non-string event payloads from legacy datalayers */
    event: z.union([z.string(), z.undefined()]).optional(),
  })
  .passthrough();

/** Union of plausible marketing “push” objects. */
export const dataLayerPushSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  dataLayerGa4LikeSchema,
  dataLayerAdObjectSchema,
]);

export interface SchemaValidationOutcome<T = unknown> {
  ok: boolean;
  data?: T;
  errors: string[];
}

/** Safe-parse helper with flattened error strings for structured logging / reports. */
export function validateAgainstSchema<S extends z.ZodTypeAny>(
  schema: S,
  value: unknown,
): SchemaValidationOutcome<z.infer<S>> {
  const result: SafeParseReturnType<unknown, z.infer<S>> = schema.safeParse(value);
  if (result.success) {
    return { ok: true, data: result.data, errors: [] };
  }
  return {
    ok: false,
    errors: result.error.errors.map((e) => `${e.path.join('.') || 'payload'} — ${e.message}`),
  };
}

/** Compose mandatory prop / eVar string checks (`prop3`, `eVar10`, AA short keys `c3`, `v10`, etc.). */
export function mandatoryAdobeBindings(
  map: AdobeParamMap,
  keys: Record<string, z.ZodTypeAny>,
): SchemaValidationOutcome<AdobeParamMap> {
  const errors: string[] = [];
  for (const [key, validator] of Object.entries(keys)) {
    const synonyms = beaconKeySynonyms(key);
    let raw: string | undefined;
    for (const syn of synonyms) {
      const v = map[syn];
      if (v !== undefined && v !== '') {
        raw = v;
        break;
      }
    }
    if (raw === undefined) {
      errors.push(`Missing beacon binding for "${key}" (accepted keys: ${synonyms.join(', ')})`);
      continue;
    }
    const parsed = validator.safeParse(raw);
    if (!parsed.success) {
      errors.push(
        `Invalid value for "${key}": ${parsed.error.errors.map((e) => e.message).join('; ')}`,
      );
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, data: map, errors: [] };
}

/**
 * Canonical + AppMeasurement abbreviated synonyms for Adobe params.
 * Extend as your contract requires (Adobe supports many permutations via processing rules).
 */
export function beaconKeySynonyms(logicalKey: string): string[] {
  const k = logicalKey.trim();
  const lowered = k.toLowerCase();
  const out = new Set<string>([k, lowered]);

  const propMatch = /^(prop|prop_)(\d{1,3})$/i.exec(k);
  if (propMatch) {
    const n = propMatch[2];
    out.add(`prop${n}`);
    out.add(`c${n}`);
  }

  const eVarMatch = /^(evar|eVar|e_var)(\d{1,3})$/i.exec(k);
  if (eVarMatch) {
    const n = eVarMatch[2];
    out.add(`eVar${n}`);
    out.add(`v${n}`);
  }

  if (/^[cv]\d+$/i.test(k)) {
    const n = k.slice(1);
    if (k.startsWith('c')) {
      out.add(`prop${n}`);
    } else {
      out.add(`eVar${n}`);
    }
  }

  const customPrefix = /^c(\d+)\.(.+)$/i.exec(k);
  if (customPrefix) {
    out.add(`prop${customPrefix[1]}.${customPrefix[2]}`);
  }

  const customEvarPrefix = /^v(\d+)\.(.+)$/i.exec(k);
  if (customEvarPrefix) {
    out.add(`eVar${customEvarPrefix[1]}.${customEvarPrefix[2]}`);
  }

  return [...out];
}

/** Normalise URL query segments + optionally JSON-ish bodies into a single string map. */
export function coalesceAdobeParams(
  flat: Record<string, unknown>,
  urlSearchParams?: URLSearchParams,
): AdobeParamMap {
  const out: AdobeParamMap = {};
  for (const [k, v] of Object.entries(flat)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') {
      out[k] = JSON.stringify(v);
    } else {
      out[k] = String(v);
    }
  }
  if (urlSearchParams) {
    urlSearchParams.forEach((value, key) => {
      if (value !== '') out[key] = value;
    });
  }
  return out;
}

/** Build a permissive matcher for datalayer GA4-ish events — useful for regression packs. */
export function buildDataLayerExpectationSchemas(eventNames: (string | RegExp)[]): {
  eventNames: (string | RegExp)[];
} {
  return { eventNames };
}

/** Optional typed map payload for validating custom dimensions stored as JSON strings or flat props. */
export const customDimensionsSchema = z.record(z.union([z.string(), z.undefined()]));

// AI Generated Code by Deloitte + Cursor (END)
