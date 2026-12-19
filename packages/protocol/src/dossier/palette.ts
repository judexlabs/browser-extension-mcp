export const ALL_PALETTE_ROLES = [
  'canvas',
  'surface',
  'surfaceSubtle',
  'textPrimary',
  'textMuted',
  'border',
  'accent',
  'accentText',
] as const;

export type PaletteRole = (typeof ALL_PALETTE_ROLES)[number];

export interface PaletteRoleSample {
  role: PaletteRole;
  hex: string;
  oklch: string;
  areaRatio: number;
  sampleCount: number;
}

export interface RootColorToken {
  name: string;
  rawValue: string;
  resolvedHex: string;
  inferredRole?: PaletteRole;
}
