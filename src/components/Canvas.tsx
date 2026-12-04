import React, { useEffect, useRef, useState } from 'react';
import type {
  FlowEdge,
  FlowNode,
  InputPortSide,
  OutputPortSide,
  Position,
  Selection,
  Viewport,
} from '../types/graph';
import {
  getBezierPath,
  getPortPosition,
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
  onRenameNode: (nodeId: string, label: string) => void;
  onConnect: (
    sourceId: string,
    targetId: string,
    sourcePort: OutputPortSide,
    targetPort: InputPortSide
  ) => void;
  onViewportChange: (viewport: Viewport) => void;
  activeNodeId?: string | null;
  activeEdgeIds?: string[];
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
  sourcePort: OutputPortSide;
  pointerPos: Position;
  startClientX: number;
  startClientY: number;
  hasMoved: boolean;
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
  onRenameNode,
  onConnect,
  onViewportChange,
  activeNodeId = null,
  activeEdgeIds = [],
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const skipBlurCommitRef = useRef(false);

  const [draggingNode, setDraggingNode] = useState<DragState | null>(null);
  const [panning, setPanning] = useState<PanState | null>(null);
  const [connecting, setConnecting] = useState<ConnectingState | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  const findNearestInputPort = (
    pos: Position,
    maxDistance = 24
  ): { nodeId: string; port: InputPortSide } | null => {
    let best: { nodeId: string; port: InputPortSide; dist: number } | null = null;

    for (const node of nodes) {
      for (const port of ['left', 'top'] as InputPortSide[]) {
        const portPos = getPortPosition(node, port);
        const dist = Math.hypot(pos.x - portPos.x, pos.y - portPos.y);
        if (dist <= maxDistance && (!best || dist < best.dist)) {
          best = { nodeId: node.id, port, dist };
        }
      }
    }

    return best ? { nodeId: best.nodeId, port: best.port } : null;
  };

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

  const startEditing = (node: FlowNode) => {
    skipBlurCommitRef.current = false;
    setEditingNodeId(node.id);
    setDraftLabel(node.label);
  };

  const commitRename = (node: FlowNode) => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }

    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== node.label) {
      onRenameNode(node.id, trimmed);
    }
    setEditingNodeId(null);
  };

  const cancelRename = () => {
    skipBlurCommitRef.current = true;
    setEditingNodeId(null);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    setConnecting(null);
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
    if (editingNodeId === node.id) {
      e.stopPropagation();
      return;
    }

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
    node: FlowNode,
    sourcePort: OutputPortSide
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;

    const svgRect = svgRef.current?.getBoundingClientRect();
    if (!svgRect) return;

    setConnecting({
      sourceId: node.id,
      sourcePort,
      pointerPos: screenToCanvas(e.clientX, e.clientY, svgRect, viewport),
      startClientX: e.clientX,
      startClientY: e.clientY,
      hasMoved: false,
    });
  };

  const handleInputPortPointerDown = (
    e: React.PointerEvent<SVGCircleElement>,
    targetNodeId: string,
    targetPort: InputPortSide
  ) => {
    e.stopPropagation();
    if (!connecting) return;

    onConnect(connecting.sourceId, targetNodeId, connecting.sourcePort, targetPort);
    setConnecting(null);
  };

  const handleInputPortPointerUp = (
    e: React.PointerEvent<SVGCircleElement>,
    targetNodeId: string,
    targetPort: InputPortSide
  ) => {
    e.stopPropagation();
    if (!connecting) return;

    onConnect(connecting.sourceId, targetNodeId, connecting.sourcePort, targetPort);
    setConnecting(null);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (connecting) {
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;

      const movedEnough =
        connecting.hasMoved ||
        Math.hypot(
          e.clientX - connecting.startClientX,
          e.clientY - connecting.startClientY
        ) > 6;

      setConnecting((prev) =>
        prev
          ? {
              ...prev,
              hasMoved: movedEnough,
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

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (connecting) {
      if (connecting.hasMoved) {
        const svgRect = svgRef.current?.getBoundingClientRect();
        if (svgRect) {
          const dropPos = screenToCanvas(e.clientX, e.clientY, svgRect, viewport);
          const target = findNearestInputPort(dropPos);
          if (target) {
            onConnect(
              connecting.sourceId,
              target.nodeId,
              connecting.sourcePort,
              target.port
            );
          }
        }
        setConnecting(null);
      }
      // If !hasMoved, keep connecting active so a second tap on an input port completes the link
      return;
    }

    if (draggingNode) {
      onNodeDragEnd(draggingNode.hasMoved);
    }
    setDraggingNode(null);
    setPanning(null);
  };

  const handlePointerCancel = () => {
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
      className={`h-screen w-screen touch-none select-none bg-slate-950 ${
        panning ? 'cursor-grabbing' : connecting ? 'cursor-crosshair' : 'cursor-grab'
      }`}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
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

          const sourceSide = edge.sourcePort ?? 'right';
          const targetSide = edge.targetPort ?? 'left';
          const isSelected =
            selection?.type === 'edge' && selection.id === edge.id;
          const isActiveEdge = activeEdgeIds.includes(edge.id);
          const d = getBezierPath(
            getPortPosition(sourceNode, sourceSide),
            getPortPosition(targetNode, targetSide),
            sourceSide,
            targetSide
          );

          return (
            <g key={edge.id}>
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
              {isActiveEdge && (
                <path
                  d={d}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={3.5}
                  strokeDasharray="8 4"
                  className="animate-flow-dash pointer-events-none"
                />
              )}
            </g>
          );
        })}

        {/* Live Dashed Preview Line */}
        {connecting && connectingSourceNode && (
          <path
            data-testid="edge-preview"
            d={getBezierPath(
              getPortPosition(connectingSourceNode, connecting.sourcePort),
              connecting.pointerPos,
              connecting.sourcePort,
              connecting.sourcePort === 'bottom' ? 'top' : 'left'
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
          const isEditing = editingNodeId === node.id;
          const isRunning = activeNodeId === node.id;
          const accentColor = node.color ?? '#38bdf8';
          const hasBadge = Boolean(isRunning || node.nodeType);

          return (
            <g
              key={node.id}
              data-testid={`node-${node.id}`}
              data-selected={isSelected ? 'true' : 'false'}
              transform={`translate(${node.position.x}, ${node.position.y})`}
              className="cursor-move"
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                startEditing(node);
              }}
            >
              {isRunning && (
                <rect
                  x={-5}
                  y={-5}
                  width={node.width + 10}
                  height={node.height + 10}
                  rx={14}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  className="animate-pulse pointer-events-none"
                />
              )}

              <rect
                width={node.width}
                height={node.height}
                rx={10}
                fill="#1e293b"
                stroke={
                  isRunning
                    ? '#10b981'
                    : isSelected || isEditing
                      ? accentColor
                      : '#475569'
                }
                strokeWidth={isRunning || isSelected || isEditing ? 2.5 : 1.5}
              />

              {/* Left Color Accent Strip */}
              <rect
                x={0}
                y={8}
                width={4}
                height={node.height - 16}
                rx={2}
                fill={isRunning ? '#10b981' : accentColor}
                className="pointer-events-none"
              />

              {hasBadge && (
                <text
                  x={node.width / 2}
                  y={13}
                  textAnchor="middle"
                  fill={isRunning ? '#34d399' : accentColor}
                  fontSize={9}
                  fontWeight={700}
                  letterSpacing="0.06em"
                  className="pointer-events-none uppercase"
                >
                  {isRunning ? 'RUNNING' : node.nodeType}
                </text>
              )}

              {isEditing ? (
                <foreignObject
                  x={10}
                  y={12}
                  width={node.width - 20}
                  height={node.height - 24}
                >
                  <input
                    data-testid={`node-input-${node.id}`}
                    type="text"
                    value={draftLabel}
                    autoFocus
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    onPointerDown={(e) => e.stopPropagation()}
                    onBlur={() => commitRename(node)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitRename(node);
                      } else if (e.key === 'Escape') {
                        cancelRename();
                      }
                    }}
                    className="h-full w-full rounded bg-slate-900 px-2 text-center text-sm font-medium text-slate-50 outline-none ring-1 ring-sky-400"
                  />
                </foreignObject>
              ) : (
                <text
                  x={node.width / 2}
                  y={hasBadge ? node.height / 2 + 5 : node.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#f8fafc"
                  fontSize={14}
                  fontWeight={500}
                  className="pointer-events-none"
                >
                  {node.label}
                </text>
              )}

              {/* Input Port (Left) */}
              <g>
                <circle
                  data-testid={`port-in-${node.id}`}
                  cx={0}
                  cy={node.height / 2}
                  r={18}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerDown={(e) => handleInputPortPointerDown(e, node.id, 'left')}
                  onPointerUp={(e) => handleInputPortPointerUp(e, node.id, 'left')}
                />
                <circle
                  cx={0}
                  cy={node.height / 2}
                  r={7}
                  fill={connecting ? '#0ea5e9' : '#0f172a'}
                  stroke="#38bdf8"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              </g>

              {/* Input Port (Top) */}
              <g>
                <circle
                  data-testid={`port-in-top-${node.id}`}
                  cx={node.width / 2}
                  cy={0}
                  r={18}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerDown={(e) => handleInputPortPointerDown(e, node.id, 'top')}
                  onPointerUp={(e) => handleInputPortPointerUp(e, node.id, 'top')}
                />
                <circle
                  cx={node.width / 2}
                  cy={0}
                  r={7}
                  fill={connecting ? '#0ea5e9' : '#0f172a'}
                  stroke="#38bdf8"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              </g>

              {/* Output Port (Right) */}
              <g>
                <circle
                  data-testid={`port-out-${node.id}`}
                  cx={node.width}
                  cy={node.height / 2}
                  r={18}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerDown={(e) => handleOutputPortPointerDown(e, node, 'right')}
                />
                <circle
                  cx={node.width}
                  cy={node.height / 2}
                  r={7}
                  fill={
                    connecting?.sourceId === node.id && connecting.sourcePort === 'right'
                      ? '#f59e0b'
                      : '#0f172a'
                  }
                  stroke="#38bdf8"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              </g>

              {/* Output Port (Bottom) */}
              <g>
                <circle
                  data-testid={`port-out-bottom-${node.id}`}
                  cx={node.width / 2}
                  cy={node.height}
                  r={18}
                  fill="transparent"
                  className="cursor-crosshair"
                  onPointerDown={(e) => handleOutputPortPointerDown(e, node, 'bottom')}
                />
                <circle
                  cx={node.width / 2}
                  cy={node.height}
                  r={7}
                  fill={
                    connecting?.sourceId === node.id && connecting.sourcePort === 'bottom'
                      ? '#f59e0b'
                      : '#0f172a'
                  }
                  stroke="#38bdf8"
                  strokeWidth={2}
                  className="pointer-events-none"
                />
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
};