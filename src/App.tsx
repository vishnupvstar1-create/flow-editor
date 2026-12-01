import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FilePlus2,
  FolderOpen,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Canvas } from './components/Canvas';
import { SavedFlowsModal } from './components/SavedFlowsModal';
import { useHistory } from './hooks/useHistory';
import type {
  FlowNode,
  GraphState,
  InputPortSide,
  OutputPortSide,
  Position,
  Selection,
  Viewport,
} from './types/graph';
import { getFitViewport } from './utils/geometry';
import { canConnect } from './utils/graphValidation';
import {
  downloadGraphJson,
  isValidGraphState,
  loadSavedGraph,
  saveGraphToStorage,
} from './utils/storage';

const INITIAL_GRAPH: GraphState = {
  nodes: [
    {
      id: 'node-1',
      label: 'Start Trigger',
      position: { x: 120, y: 180 },
      width: 160,
      height: 64,
    },
    {
      id: 'node-2',
      label: 'Transform Data',
      position: { x: 420, y: 180 },
      width: 160,
      height: 64,
    },
  ],
  edges: [
    {
      id: 'edge-1',
      sourceId: 'node-1',
      targetId: 'node-2',
    },
  ],
};

export default function App() {
  const {
    state: graph,
    set: setGraph,
    setSilent: setGraphSilent,
    commitSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistory<GraphState>(loadSavedGraph() ?? INITIAL_GRAPH);

  const [viewport, setViewport] = useState<Viewport>(() => {
    const initial = loadSavedGraph() ?? INITIAL_GRAPH;
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return getFitViewport(
        initial.nodes,
        window.innerWidth,
        window.innerHeight
      );
    }
    return { x: 0, y: 0, zoom: 1 };
  });

  const [selection, setSelection] = useState<Selection>(null);
  const [isFlowsModalOpen, setIsFlowsModalOpen] = useState(false);
  const [activeFlowId, setActiveFlowId] = useState<string | null>(null);
  const [activeFlowName, setActiveFlowName] = useState<string>('Untitled Flowchart');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStartGraphRef = useRef<GraphState | null>(null);

  useEffect(() => {
    saveGraphToStorage(graph);
  }, [graph]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selection) {
        e.preventDefault();
        if (selection.type === 'node') {
          setGraph((prev) => ({
            nodes: prev.nodes.filter((n) => n.id !== selection.id),
            edges: prev.edges.filter(
              (edge) =>
                edge.sourceId !== selection.id && edge.targetId !== selection.id
            ),
          }));
        } else {
          setGraph((prev) => ({
            ...prev,
            edges: prev.edges.filter((edge) => edge.id !== selection.id),
          }));
        }
        setSelection(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selection, setGraph, undo, redo]);

  const handleAddNode = () => {
    const nextIndex = graph.nodes.length + 1;
    const newNode: FlowNode = {
      id: `node-${Date.now()}`,
      label: `Step ${nextIndex}`,
      position: {
        x: Math.round((240 - viewport.x) / viewport.zoom + (nextIndex % 4) * 24),
        y: Math.round((240 - viewport.y) / viewport.zoom + (nextIndex % 4) * 24),
      },
      width: 160,
      height: 64,
    };

    setGraph((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
    setSelection({ type: 'node', id: newNode.id });
  };

  const handleNewBlankFlow = () => {
    const starterNode: FlowNode = {
      id: `node-${Date.now()}`,
      label: 'Start Trigger',
      position: { x: 160, y: 180 },
      width: 160,
      height: 64,
    };

    setGraph(() => ({ nodes: [starterNode], edges: [] }));
    setActiveFlowId(null);
    setActiveFlowName('Untitled Flowchart');
    setSelection(null);
    setViewport(
      getFitViewport([starterNode], window.innerWidth, window.innerHeight)
    );
  };

const handleNodeDragStart = () => {
  dragStartGraphRef.current = graph;
};

const handleMoveNode = (nodeId: string, position: Position) => {
  setGraphSilent((prev) => ({
    ...prev,
    nodes: prev.nodes.map((node) =>
      node.id === nodeId ? { ...node, position } : node
    ),
  }));
};

const handleNodeDragEnd = (didMove: boolean) => {
  if (didMove && dragStartGraphRef.current) {
    commitSnapshot(dragStartGraphRef.current);
  }
  dragStartGraphRef.current = null;
};

  const handleRenameNode = (nodeId: string, label: string) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId ? { ...node, label } : node
      ),
    }));
  };

  const handleConnect = (
    sourceId: string,
    targetId: string,
    sourcePort: OutputPortSide,
    targetPort: InputPortSide
  ) => {
    setGraph((prev) => {
      if (!canConnect(prev.edges, sourceId, targetId)) return prev;

      return {
        ...prev,
        edges: [
          ...prev.edges,
          {
            id: `edge-${sourceId}-${targetId}`,
            sourceId,
            targetId,
            sourcePort,
            targetPort,
          },
        ],
      };
    });
  };

  const handleDeleteSelected = () => {
    if (!selection) return;
    if (selection.type === 'node') {
      setGraph((prev) => ({
        nodes: prev.nodes.filter((n) => n.id !== selection.id),
        edges: prev.edges.filter(
          (edge) =>
            edge.sourceId !== selection.id && edge.targetId !== selection.id
        ),
      }));
    } else {
      setGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((edge) => edge.id !== selection.id),
      }));
    }
    setSelection(null);
  };

  const handleResetView = () => {
    setViewport(
      getFitViewport(graph.nodes, window.innerWidth, window.innerHeight)
    );
  };

  const handleOpenLocalJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed: unknown = JSON.parse(reader.result as string);
        if (!isValidGraphState(parsed)) {
          window.alert('Invalid flowchart JSON file.');
          return;
        }

        setGraph(() => parsed);
        setActiveFlowId(null);
        setActiveFlowName(file.name.replace(/\.json$/i, ''));
        setSelection(null);
        setViewport(
          getFitViewport(parsed.nodes, window.innerWidth, window.innerHeight)
        );
      } catch {
        window.alert('Could not read the selected file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden">
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2 shadow-lg backdrop-blur">
        <button
          onClick={handleAddNode}
          className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-slate-950 transition-colors hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Add Node
        </button>

        <button
          onClick={handleNewBlankFlow}
          title="Start new blank flowchart"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <FilePlus2 className="h-4 w-4" />
          <span className="hidden sm:inline">New</span>
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
        >
          <Undo2 className="h-4 w-4" />
        </button>

        <button
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-40"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <button
          onClick={handleDeleteSelected}
          disabled={!selection}
          title="Delete selected (Del)"
          aria-label="Delete selected"
          className="rounded-lg p-1.5 text-rose-400 hover:bg-slate-800 disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={handleResetView}
          title="Fit graph to screen"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{Math.round(viewport.zoom * 100)}%</span>
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={() => setIsFlowsModalOpen(true)}
          title="Save, open, or delete flowcharts on server"
          className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-sm font-medium text-sky-300 hover:bg-sky-500/20"
        >
          <Cloud className="h-4 w-4" />
          <span>Saved Flows</span>
        </button>

        <button
          onClick={() => downloadGraphJson(graph)}
          title="Export JSON file"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <Download className="h-4 w-4" />
          <span className="hidden md:inline">Export</span>
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          title="Import JSON file"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <FolderOpen className="h-4 w-4" />
          <span className="hidden md:inline">Import</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleOpenLocalJson}
          className="hidden"
        />
      </div>

      <Canvas
        nodes={graph.nodes}
        edges={graph.edges}
        viewport={viewport}
        selection={selection}
        onSelect={setSelection}
        onNodeDragStart={handleNodeDragStart}
        onMoveNode={handleMoveNode}
        onNodeDragEnd={handleNodeDragEnd}
        onRenameNode={handleRenameNode}
        onConnect={handleConnect}
        onViewportChange={setViewport}
      />

      <SavedFlowsModal
        isOpen={isFlowsModalOpen}
        currentGraph={graph}
        activeFlowId={activeFlowId}
        activeFlowName={activeFlowName}
        onClose={() => setIsFlowsModalOpen(false)}
        onSaved={({ id, name }) => {
          setActiveFlowId(id);
          setActiveFlowName(name);
        }}
        onLoadFlow={({ id, name, graph: loadedGraph }) => {
          setGraph(() => loadedGraph);
          setActiveFlowId(id);
          setActiveFlowName(name);
          setSelection(null);
          setViewport(
            getFitViewport(
              loadedGraph.nodes,
              window.innerWidth,
              window.innerHeight
            )
          );
        }}
      />
    </div>
  );
}