export interface ColorInfo {
  raw: string;
  hex: string;
  oklch: string;
  alpha: number;
  transparent: boolean;
}

export interface ContrastInfo {
  ratio: number;
  foreground: ColorInfo;
  effectiveBackground: ColorInfo;
  isLargeText: boolean;
  aaPass: boolean;
  aaaPass: boolean;
  uncertainBackground: boolean;
}

export interface TypographySnapshot {
  fontFamily: string;
  activeFont: string | null;
  fontSize: string;
  fontSizePx: number;
  lineHeight: string;
  lineHeightPx: number | null;
  fontWeight: string;
  letterSpacing: string;
  textAlign: string;
  color: ColorInfo;
  hasVisibleText: boolean;
  contrast: ContrastInfo | null;
}

export interface SurfaceSnapshot {
  backgroundColor: ColorInfo;
  backgroundImage: string;
  border: string;
  borderRadius: string;
  boxShadow: string;
  opacity: number;
  backdropFilter: string;
  transform: string;
  cursor: string;
}
