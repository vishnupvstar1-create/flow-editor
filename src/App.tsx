import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { Canvas } from './components/Canvas';
import type { FlowEdge, FlowNode, Position, Viewport } from './types/graph';
import { canConnect } from './utils/graphValidation';

const INITIAL_NODES: FlowNode[] = [
  { id: 'node-1', label: 'Start Trigger', position: { x: 120, y: 180 }, width: 160, height: 64 },
  { id: 'node-2', label: 'Transform Data', position: { x: 420, y: 180 }, width: 160, height: 64 },
];

const INITIAL_EDGES: FlowEdge[] = [
  { id: 'edge-1', sourceId: 'node-1', targetId: 'node-2' },
];

export default function App() {
  const [nodes, setNodes] = useState<FlowNode[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<FlowEdge[]>(INITIAL_EDGES);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });

  const handleMoveNode = (nodeId: string, position: Position) => {
    setNodes((prev) =>
      prev.map((node) => (node.id === nodeId ? { ...node, position } : node))
    );
  };

  const handleConnect = (sourceId: string, targetId: string) => {
    setEdges((prev) => {
      if (!canConnect(prev, sourceId, targetId)) return prev;

      return [
        ...prev,
        {
          id: `edge-${sourceId}-${targetId}`,
          sourceId,
          targetId,
        },
      ];
    });
  };

  const handleAddNode = () => {
    const nextNumber = nodes.length + 1;
    const newNode: FlowNode = {
      id: `node-${Date.now()}`,
      label: `Step ${nextNumber}`,
      position: {
        x: Math.round((200 - viewport.x) / viewport.zoom),
        y: Math.round((200 - viewport.y) / viewport.zoom),
      },
      width: 160,
      height: 64,
    };
    setNodes((prev) => [...prev, newNode]);
  };

  const handleResetView = () => {
    setViewport({ x: 0, y: 0, zoom: 1 });
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden">
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2 shadow-lg backdrop-blur">
        <button
          onClick={handleAddNode}
          className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Add Node
        </button>

        <button
          onClick={handleResetView}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          Reset ({Math.round(viewport.zoom * 100)}%)
        </button>
      </div>

      <Canvas
        nodes={nodes}
        edges={edges}
        viewport={viewport}
        onMoveNode={handleMoveNode}
        onConnect={handleConnect}
        onViewportChange={setViewport}
      />
    </div>
  );
}