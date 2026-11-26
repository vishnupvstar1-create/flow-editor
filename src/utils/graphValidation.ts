import type { FlowEdge } from '../types/graph';

/**
 * Returns true if a new edge from sourceId to targetId is valid.
 * Blocks self-loops and duplicate edges between the same pair of nodes.
 */
export function canConnect(
  edges: FlowEdge[],
  sourceId: string,
  targetId: string
): boolean {
  if (sourceId === targetId) return false;

  const isDuplicate = edges.some(
    (edge) => edge.sourceId === sourceId && edge.targetId === targetId
  );

  return !isDuplicate;
}