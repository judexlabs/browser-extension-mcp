import type { Rect } from '../verdict.ts';

export type DistanceRelation = 'disjoint' | 'contains' | 'contained-by' | 'overlapping';

export type DistanceGuideKind = 'gap' | 'inset' | 'offset';

export interface DistanceGuide {
  axis: 'x' | 'y';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  distancePx: number;
  label: string;
  kind: DistanceGuideKind;
}

export interface DistanceExtension {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ElementDistance {
  fromSelector: string;
  toSelector: string;
  fromRect: Rect;
  toRect: Rect;
  relation: DistanceRelation;
  guides: DistanceGuide[];
  extensions: DistanceExtension[];
}
