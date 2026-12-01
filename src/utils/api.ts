import type { GraphState } from '../types/graph';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';

export interface FlowSummary {
  id: string;
  name: string;
  updatedAt: string;
  nodeCount: number;
  edgeCount: number;
}

export interface SavedFlowRecord extends GraphState {
  id: string;
  name: string;
  updatedAt: string;
}

export async function fetchFlows(): Promise<FlowSummary[]> {
  const res = await fetch(`${API_BASE}/api/flows`);
  if (!res.ok) throw new Error('Failed to load saved flowcharts');
  return res.json();
}

export async function fetchFlowById(id: string): Promise<SavedFlowRecord> {
  const res = await fetch(`${API_BASE}/api/flows/${id}`);
  if (!res.ok) throw new Error('Failed to open flowchart');
  return res.json();
}

export async function saveFlowToServer(
  name: string,
  graph: GraphState,
  id?: string
): Promise<SavedFlowRecord> {
  const res = await fetch(`${API_BASE}/api/flows`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, name, nodes: graph.nodes, edges: graph.edges }),
  });
  if (!res.ok) throw new Error('Failed to save flowchart');
  return res.json();
}

export async function deleteFlowFromServer(id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/api/flows/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('Failed to delete flowchart');
}