export interface FlexContainerInfo {
  direction: string;
  wrap: string;
  justifyContent: string;
  alignItems: string;
  gap: string;
}

export interface FlexItemInfo {
  flexGrow: string;
  flexShrink: string;
  flexBasis: string;
  alignSelf: string;
}

export interface GridContainerInfo {
  templateColumns: string;
  templateRows: string;
  autoFlow: string;
  gap: string;
}

export interface GridItemInfo {
  column: string;
  row: string;
  justifySelf: string;
  alignSelf: string;
}

export interface LayoutSnapshot {
  display: string;
  position: string;
  zIndex: string;
  createsStackingContext: boolean;
  stackingReason?: string;
  overflowX: string;
  overflowY: string;
  flex?: FlexContainerInfo;
  flexItem?: FlexItemInfo;
  grid?: GridContainerInfo;
  gridItem?: GridItemInfo;
}
