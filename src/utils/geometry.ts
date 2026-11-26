
import type { FlowNode, Position, Viewport } from '../types/graph';

export function screenToCanvas(
  clientX: number,
  clientY: number,
  svgRect: Pick<DOMRect, 'left' | 'top'>,
  viewport: Viewport
): Position {
  return {
    x: (clientX - svgRect.left - viewport.x) / viewport.zoom,
    y: (clientY - svgRect.top - viewport.y) / viewport.zoom,
  };
}

export function zoomTowardsPoint(
  viewport: Viewport,
  clientX: number,
  clientY: number,
  svgRect: Pick<DOMRect, 'left' | 'top'>,
  zoomFactor: number,
  minZoom = 0.25,
  maxZoom = 2.5
): Viewport {
  const nextZoom = Math.min(maxZoom, Math.max(minZoom, viewport.zoom * zoomFactor));
  const scaleRatio = nextZoom / viewport.zoom;

  const cursorX = clientX - svgRect.left;
  const cursorY = clientY - svgRect.top;

  return {
    zoom: Number(nextZoom.toFixed(4)),
    x: cursorX - (cursorX - viewport.x) * scaleRatio,
    y: cursorY - (cursorY - viewport.y) * scaleRatio,
  };
}

export function getOutputPortPosition(node: FlowNode): Position {
  return {
    x: node.position.x + node.width,
    y: node.position.y + node.height / 2,
  };
}

export function getInputPortPosition(node: FlowNode): Position {
  return {
    x: node.position.x,
    y: node.position.y + node.height / 2,
  };
}

export function getBezierPath(source: Position, target: Position): string {
  const dx = Math.abs(target.x - source.x);
  const controlOffset = Math.max(dx * 0.5, 50);

  const cx1 = source.x + controlOffset;
  const cy1 = source.y;
  const cx2 = target.x - controlOffset;
  const cy2 = target.y;

  return `M ${source.x} ${source.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${target.x} ${target.y}`;
}