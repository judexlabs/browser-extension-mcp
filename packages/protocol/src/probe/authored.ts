export interface AuthoredRuleDeclaration {
  property: string;
  value: string;
  important: boolean;
}

export type AuthoredStyleSource = 'inline' | 'style-tag' | 'same-origin-sheet';

export type AuthoredRuleKind = 'component' | 'utility' | 'base';

export interface AuthoredStyleRule {
  selector: string;
  source: AuthoredStyleSource;
  kind?: AuthoredRuleKind;
  utilityClass?: string;
  media?: string;
  declarations: AuthoredRuleDeclaration[];
}

export interface AuthoredStylesSnapshot {
  rules: AuthoredStyleRule[];
  customPropertiesUsed: string[];
  skippedCrossOriginSheets: number;
}
