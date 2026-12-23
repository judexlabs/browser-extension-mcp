import { DESIGN_SPEC_SCHEMA_VERSION, FORBIDDEN_PATTERN_IDS } from '@judexlabs/inquest-protocol';
import { z } from 'zod';

export const tabIdSchema = z.number().int().positive().optional();

export const outputFormatSchema = z.enum(['json', 'markdown', 'both']).default('both');

export const seoGeoEnvironmentModeSchema = z.enum(['auto', 'dev', 'prod']).default('auto');

const partialRolesSchema = z.object({
  canvas: z.string().min(1).optional(),
  surface: z.string().min(1).optional(),
  surfaceSubtle: z.string().min(1).optional(),
  textPrimary: z.string().min(1).optional(),
  textMuted: z.string().min(1).optional(),
  border: z.string().min(1).optional(),
  accent: z.string().min(1).optional(),
  accentText: z.string().min(1).optional(),
});

export const partialThemePatchSchema = z.object({
  id: z.string().min(1).optional(),
  name: z.string().min(1),
  targetMode: z.enum(['light', 'dark']),
  rationale: z.string(),
  roles: partialRolesSchema,
  tokenOverrides: z.record(z.string(), z.string()).optional(),
});

export const focusTargetSchema = z
  .object({
    tabId: tabIdSchema,
    findingId: z.string().min(1).optional(),
    selector: z.string().min(1).optional(),
  })
  .refine((value) => (value.findingId !== undefined) !== (value.selector !== undefined), {
    message: 'Provide exactly one of findingId or selector.',
  });

const designSpecSchema = z.object({
  schemaVersion: z.literal(DESIGN_SPEC_SCHEMA_VERSION).default(DESIGN_SPEC_SCHEMA_VERSION),
  name: z.string().min(1),
  source: z
    .enum(['design-md', 'tailwind-theme', 'page-baseline', 'manual-json'])
    .default('manual-json'),
  path: z.string().min(1).optional(),
  colors: z
    .object({
      allowed: z.array(z.string().min(1)).optional(),
      light: z.array(z.string().min(1)).optional(),
      dark: z.array(z.string().min(1)).optional(),
      oklchTolerance: z.number().nonnegative().optional(),
    })
    .optional(),
  typography: z
    .object({
      allowedFonts: z.array(z.string().min(1)),
      allowedSizesPx: z.array(z.number().positive()).optional(),
      bodySizeRangePx: z
        .object({
          min: z.number().positive(),
          max: z.number().positive(),
        })
        .optional(),
    })
    .optional(),
  radii: z
    .object({
      allowedPx: z.array(z.number().nonnegative()),
    })
    .optional(),
  forbidden: z.array(z.enum(FORBIDDEN_PATTERN_IDS)).optional(),
  notes: z.array(z.string()).optional(),
});

export const setDesignSpecSchema = z
  .object({
    tabId: tabIdSchema,
    spec: designSpecSchema.optional(),
    rawText: z.string().min(1).optional(),
    format: z.enum(['auto', 'design-md', 'css-tokens']).optional(),
    lockCurrentPage: z.boolean().optional(),
    clear: z.boolean().optional(),
  })
  .refine(
    (value) => {
      const modeCount = [
        value.spec !== undefined,
        value.rawText !== undefined,
        value.lockCurrentPage === true,
        value.clear === true,
      ].filter(Boolean).length;

      return modeCount === 1;
    },
    {
      message: 'Provide exactly one of spec, rawText, lockCurrentPage: true, or clear: true.',
    },
  );
