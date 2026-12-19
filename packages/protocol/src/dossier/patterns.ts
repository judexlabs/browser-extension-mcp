import type { Rect } from '../verdict.ts';

export interface DossierRegion {
  refId: string;
  selector: string;
  landmark: string;
  rect: Rect;
  areaRatio: number;
  visualWeight: number;
  headingText?: string;
  interactiveCount: number;
}

export interface DossierFormPattern {
  refId: string;
  selector: string;
  placement: 'inline-main' | 'dialog-or-drawer' | 'sidebar' | 'header-or-footer' | 'popover';
  fieldCount: number;
  fieldTypes: string[];
  submitLabel?: string;
  inferredIntent: 'create-or-edit' | 'search-or-filter' | 'auth' | 'subscribe' | 'unknown';
  hasSurroundingListOrTable: boolean;
  areaRatio: number;
}

export interface DossierTablePattern {
  refId: string;
  selector: string;
  columnCount: number;
  rowCount: number;
  headerLabels: string[];
  avgCellChars: number;
  hasRichMediaCell: boolean;
  hasActionColumn: boolean;
  hasSortOrFilterCue: boolean;
}

export interface DossierListPattern {
  refId: string;
  selector: string;
  layout: 'vertical-list' | 'card-grid';
  itemCount: number;
  avgFieldsPerItem: number;
  hasMedia: boolean;
  hasNumericColumns: boolean;
}

export interface DossierCtaPattern {
  refId: string;
  selector: string;
  label: string;
  visualStyle: 'solid-accent' | 'solid-neutral' | 'outline' | 'ghost';
  aboveFold: boolean;
  regionRefId?: string;
}
