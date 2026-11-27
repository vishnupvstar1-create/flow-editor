import { describe, expect, it } from 'vitest';
import type { FlowEdge } from '../types/graph';
import { canConnect } from '../utils/graphValidation';

describe('canConnect', () => {
  const existingEdges: FlowEdge[] = [
    { id: 'edge-1', sourceId: 'node-1', targetId: 'node-2' },
  ];

  it('allows connecting two distinct nodes with no existing edge', () => {
    expect(canConnect(existingEdges, 'node-2', 'node-3')).toBe(true);
  });

  it('blocks self-loops where sourceId equals targetId', () => {
    expect(canConnect(existingEdges, 'node-1', 'node-1')).toBe(false);
  });

  it('blocks duplicate edges with the same source and target', () => {
    expect(canConnect(existingEdges, 'node-1', 'node-2')).toBe(false);
  });

  it('allows a reverse-direction edge between connected nodes', () => {
    expect(canConnect(existingEdges, 'node-2', 'node-1')).toBe(true);
  });
});