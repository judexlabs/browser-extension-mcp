import type { ComponentSourceHint } from '../component-source.ts';
import type { Finding } from '../verdict.ts';
import type { AuthoredStylesSnapshot } from './authored.ts';
import type { BoxModelSnapshot } from './box.ts';
import type { LayoutSnapshot } from './layout.ts';
import type { SurfaceSnapshot, TypographySnapshot } from './surface.ts';
import type { TechStackItem } from './tech-stack.ts';

export const PROBE_SCHEMA_VERSION = 1 as const;

export type ProbeDetailLevel = 'summary' | 'full';

export interface DomNodeRef {
  label: string;
  tag: string;
  id: string | null;
  classes: string[];
  selector: string;
}

export interface ElementIdentity {
  tag: string;
  id: string | null;
  classes: string[];
  selector: string;
  role: string | null;
  accessibleName: string | null;
  textPreview: string | null;
}

export interface ElementProbe {
  schemaVersion: typeof PROBE_SCHEMA_VERSION;
  detail: ProbeDetailLevel;
  timestamp: number;
  durationMs: number;
  identity: ElementIdentity;
  boxModel: BoxModelSnapshot;
  layout: LayoutSnapshot;
  typography: TypographySnapshot;
  surface: SurfaceSnapshot;
  diagnostics: Finding[];
  ancestors?: DomNodeRef[];
  children?: DomNodeRef[];
  authored?: AuthoredStylesSnapshot;
  techStack?: TechStackItem[];
  sourceHint?: ComponentSourceHint;
}
