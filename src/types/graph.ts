export interface Position {
  x: number;
  y: number;
}

export interface FlowNode {
  id: string;
  label: string;
  position: Position;
  width: number;
  height: number;
}

export interface FlowEdge {
  id: string;
  sourceId: string;
  targetId: string;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}