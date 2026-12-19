export type TechCategory =
  | 'meta-framework'
  | 'framework'
  | 'ui-library'
  | 'css-framework'
  | 'css-in-js'
  | 'library'
  | 'cms';

export interface TechStackItem {
  id: string;
  name: string;
  category: TechCategory;
  version?: string;
  evidence: string[];
}

export type TechStackSnapshot = TechStackItem[];

export type RuntimeTechSignals = Record<string, string | true>;
