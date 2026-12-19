import type { Rect } from '../verdict.ts';

export interface BoxEdges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BoxModelSnapshot {
  rect: Rect;
  contentRect: Rect;
  paddingRect: Rect;
  marginRect: Rect;
  margin: BoxEdges;
  border: BoxEdges;
  padding: BoxEdges;
  boxSizing: string;
  scrollWidth: number;
  scrollHeight: number;
  clientWidth: number;
  clientHeight: number;
}
