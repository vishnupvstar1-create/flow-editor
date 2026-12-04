import type { GraphState } from '../types/graph';

export interface ExecutionStep {
  nodeId: string;
  nodeLabel: string;
  incomingEdgeIds: string[];
  outgoingEdgeIds: string[];
}

export function buildExecutionSteps(graph: GraphState): ExecutionStep[] {
  const { nodes, edges } = graph;
  if (nodes.length === 0) return [];

  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  const incomingEdges = new Map<string, string[]>();
  const outgoingEdges = new Map<string, string[]>();

  for (const node of nodes) {
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
    incomingEdges.set(node.id, []);
    outgoingEdges.set(node.id, []);
  }

  for (const edge of edges) {
    if (!inDegree.has(edge.sourceId) || !inDegree.has(edge.targetId)) continue;
    inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
    adjacency.get(edge.sourceId)?.push(edge.targetId);
    incomingEdges.get(edge.targetId)?.push(edge.id);
    outgoingEdges.get(edge.sourceId)?.push(edge.id);
  }

  const queue: string[] = nodes
    .filter((node) => (inDegree.get(node.id) ?? 0) === 0)
    .map((node) => node.id);

  const orderedIds: string[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    orderedIds.push(currentId);

    for (const nextId of adjacency.get(currentId) ?? []) {
      const updated = (inDegree.get(nextId) ?? 1) - 1;
      inDegree.set(nextId, updated);
      if (updated <= 0 && !visited.has(nextId)) {
        queue.push(nextId);
      }
    }
  }

  // Append any remaining nodes (e.g., cyclic subgraphs) so every node runs once
  for (const node of nodes) {
    if (!visited.has(node.id)) {
      orderedIds.push(node.id);
    }
  }

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  return orderedIds.map((nodeId) => ({
    nodeId,
    nodeLabel: nodeMap.get(nodeId)?.label ?? nodeId,
    incomingEdgeIds: incomingEdges.get(nodeId) ?? [],
    outgoingEdgeIds: outgoingEdges.get(nodeId) ?? [],
  }));
}