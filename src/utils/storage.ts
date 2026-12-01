import type { GraphState } from '../types/graph';

const STORAGE_KEY = 'flow-editor-graph-v1';

export function isValidGraphState(data: unknown): data is GraphState {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Record<string, unknown>;

  if (!Array.isArray(candidate.nodes) || !Array.isArray(candidate.edges)) {
    return false;
  }

const nodesValid = candidate.nodes.every((n) => {
    if (!n || typeof n !== 'object') return false;
    const node = n as Record<string, unknown>;
    const pos = node.position as Record<string, unknown> | null;

    return (
      typeof node.id === 'string' &&
      typeof node.label === 'string' &&
      typeof node.width === 'number' &&
      typeof node.height === 'number' &&
      pos !== null &&
      typeof pos === 'object' &&
      typeof pos.x === 'number' &&
      typeof pos.y === 'number'
    );
  });

  const edgesValid = candidate.edges.every(
    (e) =>
      e &&
      typeof e === 'object' &&
      typeof (e as Record<string, unknown>).id === 'string' &&
      typeof (e as Record<string, unknown>).sourceId === 'string' &&
      typeof (e as Record<string, unknown>).targetId === 'string'
  );

  return nodesValid && edgesValid;
}

export function loadSavedGraph(): GraphState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidGraphState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveGraphToStorage(graph: GraphState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(graph));
  } catch {
    // Ignore storage quota errors in private browsing modes
  }
}

export function downloadGraphJson(graph: GraphState): void {
  const json = JSON.stringify(graph, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `flowchart-${Date.now()}.json`;
  link.click();

  URL.revokeObjectURL(url);
}