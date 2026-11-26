import React, { useEffect, useRef, useState } from 'react';
import type { FlowEdge, FlowNode, Position, Viewport } from '../types/graph';
import {
  getBezierPath,
  getInputPortPosition,
  getOutputPortPosition,
  screenToCanvas,
  zoomTowardsPoint,
} from '../utils/geometry';

interface CanvasProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: Viewport;
  onMoveNode: (nodeId: string, position: Position) => void;
  onViewportChange: (viewport: Viewport) => void;
}

interface DragState {
  nodeId: string;
  offsetX: number;
  offsetY: number;
}

interface PanState {
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
}

export const Canvas: React.FC<CanvasProps> = ({
  nodes,
  edges,
  viewport,
  onMoveNode,
  onViewportChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingNode, setDraggingNode] = useState<DragState | null>(null);
  const [panning, setPanning] = useState<PanState | null>(null);

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const svgRect = svg.getBoundingClientRect();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;

      onViewportChange(
        zoomTowardsPoint(viewport, e.clientX, e.clientY, svgRect, zoomFactor)
      );
    };

    svg.addEventListener('wheel', handleWheel, { passive: false });
    return () => svg.removeEventListener('wheel', handleWheel);
  }, [viewport, onViewportChange]);

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setPanning({
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: viewport.x,
      originY: viewport.y,
    });
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<SVGGElement>,
    node: FlowNode
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    const svgRect = svgRef.current?.getBoundingClientRect();
    if (!svgRect) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const pointerPos = screenToCanvas(e.clientX, e.clientY, svgRect, viewport);

    setDraggingNode({
      nodeId: node.id,
      offsetX: pointerPos.x - node.position.x,
      offsetY: pointerPos.y - node.position.y,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingNode) {
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;

      const pointerPos = screenToCanvas(e.clientX, e.clientY, svgRect, viewport);
      onMoveNode(draggingNode.nodeId, {
        x: Math.round(pointerPos.x - draggingNode.offsetX),
        y: Math.round(pointerPos.y - draggingNode.offsetY),
      });
      return;
    }

    if (panning) {
      const dx = e.clientX - panning.startClientX;
      const dy = e.clientY - panning.startClientY;
      onViewportChange({
        ...viewport,
        x: panning.originX + dx,
        y: panning.originY + dy,
      });
    }
  };

  const handlePointerUp = () => {
    setDraggingNode(null);
    setPanning(null);
  };

  const gridSize = 24 * viewport.zoom;

  return (
    <svg
      ref={svgRef}
      data-testid="flow-canvas"
      className={`h-screen w-screen select-none bg-slate-950 ${
        panning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <defs>
        <pattern
          id="dot-grid"
          width={gridSize}
          height={gridSize}
          patternUnits="userSpaceOnUse"
          x={viewport.x % gridSize}
          y={viewport.y % gridSize}
        >
          <circle cx={1.5} cy={1.5} r={1.2} fill="#334155" />
        </pattern>

        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#38bdf8" />
        </marker>
      </defs>

      <rect width="100%" height="100%" fill="url(#dot-grid)" />

      <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
        {edges.map((edge) => {
          const sourceNode = nodeMap.get(edge.sourceId);
          const targetNode = nodeMap.get(edge.targetId);
          if (!sourceNode || !targetNode) return null;

          const d = getBezierPath(
            getOutputPortPosition(sourceNode),
            getInputPortPosition(targetNode)
          );

          return (
            <path
              key={edge.id}
              data-testid={`edge-${edge.id}`}
              d={d}
              fill="none"
              stroke="#38bdf8"
              strokeWidth={2}
              markerEnd="url(#arrowhead)"
            />
          );
        })}

        {nodes.map((node) => (
          <g
            key={node.id}
            data-testid={`node-${node.id}`}
            transform={`translate(${node.position.x}, ${node.position.y})`}
            className="cursor-move"
            onPointerDown={(e) => handleNodePointerDown(e, node)}
          >
            <rect
              width={node.width}
              height={node.height}
              rx={10}
              fill="#1e293b"
              stroke="#475569"
              strokeWidth={1.5}
            />

            <text
              x={node.width / 2}
              y={node.height / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#f8fafc"
              fontSize={14}
              fontWeight={500}
              className="pointer-events-none"
            >
              {node.label}
            </text>

            <circle
              data-testid={`port-in-${node.id}`}
              cx={0}
              cy={node.height / 2}
              r={6}
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth={2}
            />

            <circle
              data-testid={`port-out-${node.id}`}
              cx={node.width}
              cy={node.height / 2}
              r={6}
              fill="#0f172a"
              stroke="#38bdf8"
              strokeWidth={2}
            />
          </g>
        ))}
      </g>
    </svg>
  );
};