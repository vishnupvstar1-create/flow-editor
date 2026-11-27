import React, { useEffect, useRef, useState } from 'react';
import type {
  FlowEdge,
  FlowNode,
  Position,
  Selection,
  Viewport,
} from '../types/graph';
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
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onNodeDragStart: () => void;
  onMoveNode: (nodeId: string, position: Position) => void;
  onNodeDragEnd: (didMove: boolean) => void;
  onConnect: (sourceId: string, targetId: string) => void;
  onViewportChange: (viewport: Viewport) => void;
}

interface DragState {
  nodeId: string;
  offsetX: number;
  offsetY: number;
  hasMoved: boolean;
}

interface PanState {
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
}

interface ConnectingState {
  sourceId: string;
  pointerPos: Position;
}

export const Canvas: React.FC<CanvasProps> = ({
  nodes,
  edges,
  viewport,
  selection,
  onSelect,
  onNodeDragStart,
  onMoveNode,
  onNodeDragEnd,
  onConnect,
  onViewportChange,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingNode, setDraggingNode] = useState<DragState | null>(null);
  const [panning, setPanning] = useState<PanState | null>(null);
  const [connecting, setConnecting] = useState<ConnectingState | null>(null);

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
    onSelect(null);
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

    onSelect({ type: 'node', id: node.id });

    const svgRect = svgRef.current?.getBoundingClientRect();
    if (!svgRect) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const pointerPos = screenToCanvas(e.clientX, e.clientY, svgRect, viewport);

    onNodeDragStart();
    setDraggingNode({
      nodeId: node.id,
      offsetX: pointerPos.x - node.position.x,
      offsetY: pointerPos.y - node.position.y,
      hasMoved: false,
    });
  };

  const handleEdgePointerDown = (
    e: React.PointerEvent<SVGPathElement>,
    edgeId: string
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect({ type: 'edge', id: edgeId });
  };

  const handleOutputPortPointerDown = (
    e: React.PointerEvent<SVGCircleElement>,
    node: FlowNode
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    const svgRect = svgRef.current?.getBoundingClientRect();
    if (!svgRect) return;

    setConnecting({
      sourceId: node.id,
      pointerPos: screenToCanvas(e.clientX, e.clientY, svgRect, viewport),
    });
  };

  const handleInputPortPointerUp = (
    e: React.PointerEvent<SVGCircleElement>,
    targetNodeId: string
  ) => {
    e.stopPropagation();
    if (!connecting) return;

    onConnect(connecting.sourceId, targetNodeId);
    setConnecting(null);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (connecting) {
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;

      setConnecting((prev) =>
        prev
          ? {
              ...prev,
              pointerPos: screenToCanvas(e.clientX, e.clientY, svgRect, viewport),
            }
          : null
      );
      return;
    }

    if (draggingNode) {
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;

      const pointerPos = screenToCanvas(e.clientX, e.clientY, svgRect, viewport);
      if (!draggingNode.hasMoved) {
        setDraggingNode((prev) => (prev ? { ...prev, hasMoved: true } : null));
      }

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
    if (draggingNode) {
      onNodeDragEnd(draggingNode.hasMoved);
    }
    setDraggingNode(null);
    setPanning(null);
    setConnecting(null);
  };

  const gridSize = 24 * viewport.zoom;
  const connectingSourceNode = connecting ? nodeMap.get(connecting.sourceId) : null;

  return (
    <svg
      ref={svgRef}
      data-testid="flow-canvas"
      className={`h-screen w-screen select-none bg-slate-950 ${
        panning ? 'cursor-grabbing' : connecting ? 'cursor-crosshair' : 'cursor-grab'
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

        <marker
          id="arrowhead-selected"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#f59e0b" />
        </marker>
      </defs>

      <rect width="100%" height="100%" fill="url(#dot-grid)" />

      <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
        {/* Existing Edges */}
        {edges.map((edge) => {
          const sourceNode = nodeMap.get(edge.sourceId);
          const targetNode = nodeMap.get(edge.targetId);
          if (!sourceNode || !targetNode) return null;

          const isSelected =
            selection?.type === 'edge' && selection.id === edge.id;
          const d = getBezierPath(
            getOutputPortPosition(sourceNode),
            getInputPortPosition(targetNode)
          );

          return (
            <g key={edge.id}>
              {/* Wide invisible hit target for easier clicking */}
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                className="cursor-pointer"
                onPointerDown={(e) => handleEdgePointerDown(e, edge.id)}
              />
              <path
                data-testid={`edge-${edge.id}`}
                data-selected={isSelected ? 'true' : 'false'}
                d={d}
                fill="none"
                stroke={isSelected ? '#f59e0b' : '#38bdf8'}
                strokeWidth={isSelected ? 3 : 2}
                markerEnd={
                  isSelected ? 'url(#arrowhead-selected)' : 'url(#arrowhead)'
                }
                className="pointer-events-none"
              />
            </g>
          );
        })}

        {/* Live Dashed Preview Line */}
        {connecting && connectingSourceNode && (
          <path
            data-testid="edge-preview"
            d={getBezierPath(
              getOutputPortPosition(connectingSourceNode),
              connecting.pointerPos
            )}
            fill="none"
            stroke="#94a3b8"
            strokeWidth={2}
            strokeDasharray="6 4"
            className="pointer-events-none"
          />
        )}

        {/* Nodes */}
        {nodes.map((node) => {
          const isSelected =
            selection?.type === 'node' && selection.id === node.id;

          return (
            <g
              key={node.id}
              data-testid={`node-${node.id}`}
              data-selected={isSelected ? 'true' : 'false'}
              transform={`translate(${node.position.x}, ${node.position.y})`}
              className="cursor-move"
              onPointerDown={(e) => handleNodePointerDown(e, node)}
            >
              <rect
                width={node.width}
                height={node.height}
                rx={10}
                fill="#1e293b"
                stroke={isSelected ? '#38bdf8' : '#475569'}
                strokeWidth={isSelected ? 2.5 : 1.5}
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

              {/* Input Port (Left) */}
              <circle
                data-testid={`port-in-${node.id}`}
                cx={0}
                cy={node.height / 2}
                r={7}
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth={2}
                className="cursor-crosshair transition-colors hover:fill-sky-400"
                onPointerUp={(e) => handleInputPortPointerUp(e, node.id)}
              />

              {/* Output Port (Right) */}
              <circle
                data-testid={`port-out-${node.id}`}
                cx={node.width}
                cy={node.height / 2}
                r={7}
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth={2}
                className="cursor-crosshair transition-colors hover:fill-sky-400"
                onPointerDown={(e) => handleOutputPortPointerDown(e, node)}
              />
            </g>
          );
        })}
      </g>
    </svg>
  );
};