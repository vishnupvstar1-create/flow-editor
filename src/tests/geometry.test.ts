import { describe, expect, it } from 'vitest';
import type { FlowNode, Viewport } from '../types/graph';
import {
  getBezierPath,
  getInputPortPosition,
  getOutputPortPosition,
  screenToCanvas,
  zoomTowardsPoint,
} from '../utils/geometry';

describe('screenToCanvas', () => {
  it('returns identical coordinates at default viewport and zero offset', () => {
    const viewport: Viewport = { x: 0, y: 0, zoom: 1 };
    const svgRect = { left: 0, top: 0 };

    expect(screenToCanvas(150, 200, svgRect, viewport)).toEqual({
      x: 150,
      y: 200,
    });
  });

  it('accounts for svg offset, pan, and zoom level', () => {
    const viewport: Viewport = { x: 100, y: 50, zoom: 2 };
    const svgRect = { left: 20, top: 10 };

    expect(screenToCanvas(220, 160, svgRect, viewport)).toEqual({
      x: 50,
      y: 50,
    });
  });
});

describe('zoomTowardsPoint', () => {
  it('keeps the world point under the cursor fixed when zooming in', () => {
    const initialViewport: Viewport = { x: 0, y: 0, zoom: 1 };
    const svgRect = { left: 0, top: 0 };
    const cursorX = 200;
    const cursorY = 100;

    const worldBefore = screenToCanvas(cursorX, cursorY, svgRect, initialViewport);
    const nextViewport = zoomTowardsPoint(initialViewport, cursorX, cursorY, svgRect, 2);
    const worldAfter = screenToCanvas(cursorX, cursorY, svgRect, nextViewport);

    expect(nextViewport).toEqual({ x: -200, y: -100, zoom: 2 });
    expect(worldAfter).toEqual(worldBefore);
  });

  it('clamps zoom to maxZoom and minZoom bounds', () => {
    const svgRect = { left: 0, top: 0 };

    const zoomedIn = zoomTowardsPoint({ x: 0, y: 0, zoom: 2 }, 100, 100, svgRect, 2);
    expect(zoomedIn.zoom).toBe(2.5);

    const zoomedOut = zoomTowardsPoint({ x: 0, y: 0, zoom: 0.3 }, 100, 100, svgRect, 0.5);
    expect(zoomedOut.zoom).toBe(0.25);
  });
});

describe('port positions', () => {
  const node: FlowNode = {
    id: 'node-1',
    label: 'Start',
    position: { x: 100, y: 200 },
    width: 160,
    height: 64,
  };

  it('calculates left-centre input port coordinates', () => {
    expect(getInputPortPosition(node)).toEqual({ x: 100, y: 232 });
  });

  it('calculates right-centre output port coordinates', () => {
    expect(getOutputPortPosition(node)).toEqual({ x: 260, y: 232 });
  });
});

describe('getBezierPath', () => {
  it('builds a symmetric horizontal cubic Bézier path for spaced nodes', () => {
    const path = getBezierPath({ x: 100, y: 200 }, { x: 300, y: 200 });
    expect(path).toBe('M 100 200 C 200 200, 200 200, 300 200');
  });

  it('enforces a minimum 50px control offset when nodes are horizontally close', () => {
    const path = getBezierPath({ x: 100, y: 100 }, { x: 140, y: 200 });
    expect(path).toBe('M 100 100 C 150 100, 90 200, 140 200');
  });

  it('maintains smooth outward curves when target is placed to the left of source', () => {
    const path = getBezierPath({ x: 300, y: 100 }, { x: 100, y: 200 });
    expect(path).toBe('M 300 100 C 400 100, 0 200, 100 200');
  });
});