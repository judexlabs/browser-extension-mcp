import type { PaletteRoleSample, RootColorToken } from './dossier/palette.ts';
import type {
  DossierCtaPattern,
  DossierFormPattern,
  DossierListPattern,
  DossierRegion,
  DossierTablePattern,
} from './dossier/patterns.ts';
import type { DesignSpecRef } from './future.ts';
import type { TechStackSnapshot } from './probe/tech-stack.ts';
import type { ViewportSnapshot } from './verdict.ts';

export * from './design-spec.ts';

export * from './dossier/palette.ts';

export * from './dossier/patterns.ts';

export const DOSSIER_SCHEMA_VERSION = 1 as const;

export interface PageDossier {
  schemaVersion: typeof DOSSIER_SCHEMA_VERSION;
  timestamp: number;
  durationMs: number;
  meta: {
    url: string;
    title: string;
    lang: string;
    viewport: ViewportSnapshot;
    documentHeight: number;
    techStack?: TechStackSnapshot;
  };
  contentCues: {
    h1Text?: string;
    navItems: string[];
    primaryHeadings: string[];
    textExcerpt: string;
  };
  palette: {
    mode: 'light' | 'dark' | 'mixed';
    roles: PaletteRoleSample[];
    rootColorTokens: RootColorToken[];
    distinctNeutralCount: number;
    distinctAccentCount: number;
  };
  typography: {
    bodyFont: string | null;
    bodySizePx: number;
    headingFont: string | null;
    levels: Array<{
      tag: string;
      sizePx: number;
      weight: number;
      lineHeightPx: number | null;
      count: number;
    }>;
  };
  regions: DossierRegion[];
  interactionPatterns: {
    forms: DossierFormPattern[];
    tables: DossierTablePattern[];
    lists: DossierListPattern[];
    dialogCount: number;
    openDialogCount: number;
    primaryCtas: DossierCtaPattern[];
  };
  deterministicSummary?: {
    vetoCount: number;
    warnCount: number;
    countsByRule: Record<string, number>;
  };
  rootTypographyTokens?: Array<{ name: string; rawValue: string }>;
  rootRadiusTokens?: Array<{ name: string; rawValue: string }>;
  designSpecRef?: DesignSpecRef;
}
