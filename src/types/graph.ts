export interface Position {
  x: number;
  y: number;
}

export type InputPortSide = 'left' | 'top';
export type OutputPortSide = 'right' | 'bottom';
export type PortSide = InputPortSide | OutputPortSide;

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
  sourcePort?: OutputPortSide;
  targetPort?: InputPortSide;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface GraphState {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

export type Selection =
  | { type: 'node'; id: string }
  | { type: 'edge'; id: string }
  | null;