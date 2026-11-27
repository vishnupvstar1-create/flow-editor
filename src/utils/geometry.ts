import type { FlowNode, PortSide, Position, Viewport } from '../types/graph';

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

export function getPortPosition(node: FlowNode, side: PortSide): Position {
  switch (side) {
    case 'top':
      return { x: node.position.x + node.width / 2, y: node.position.y };
    case 'bottom':
      return { x: node.position.x + node.width / 2, y: node.position.y + node.height };
    case 'left':
      return { x: node.position.x, y: node.position.y + node.height / 2 };
    case 'right':
      return { x: node.position.x + node.width, y: node.position.y + node.height / 2 };
  }
}

export function getOutputPortPosition(node: FlowNode): Position {
  return getPortPosition(node, 'right');
}

export function getInputPortPosition(node: FlowNode): Position {
  return getPortPosition(node, 'left');
}

export function getBezierPath(
  source: Position,
  target: Position,
  sourceSide: PortSide = 'right',
  targetSide: PortSide = 'left'
): string {
  const isVertical = sourceSide === 'bottom' || targetSide === 'top';

  if (isVertical) {
    const dy = Math.abs(target.y - source.y);
    const controlOffset = Math.max(dy * 0.5, 50);

    const cx1 = source.x;
    const cy1 = source.y + controlOffset;
    const cx2 = target.x;
    const cy2 = target.y - controlOffset;

    return `M ${source.x} ${source.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${target.x} ${target.y}`;
  }

  const dx = Math.abs(target.x - source.x);
  const controlOffset = Math.max(dx * 0.5, 50);

  const cx1 = source.x + controlOffset;
  const cy1 = source.y;
  const cx2 = target.x - controlOffset;
  const cy2 = target.y;

  return `M ${source.x} ${source.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${target.x} ${target.y}`;
}

/**
 * Calculates a viewport that fits all nodes inside the given screen dimensions.
 */
export function getFitViewport(
  nodes: FlowNode[],
  containerWidth: number,
  containerHeight: number,
  padding = 48
): Viewport {
  if (nodes.length === 0) return { x: 0, y: 0, zoom: 1 };

  const minX = Math.min(...nodes.map((n) => n.position.x));
  const minY = Math.min(...nodes.map((n) => n.position.y));
  const maxX = Math.max(...nodes.map((n) => n.position.x + n.width));
  const maxY = Math.max(...nodes.map((n) => n.position.y + n.height));

  const graphWidth = maxX - minX;
  const graphHeight = maxY - minY;

  const availableWidth = Math.max(containerWidth - padding * 2, 100);
  const availableHeight = Math.max(containerHeight - padding * 2 - 72, 100);

  const zoom = Math.min(1, Math.max(0.25, Math.min(availableWidth / graphWidth, availableHeight / graphHeight)));

  const x = (containerWidth - graphWidth * zoom) / 2 - minX * zoom;
  const y = (containerHeight - graphHeight * zoom) / 2 - minY * zoom + 24;

  return {
    x: Math.round(x),
    y: Math.round(y),
    zoom: Number(zoom.toFixed(4)),
  };
}
