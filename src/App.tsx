import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Canvas } from './components/Canvas';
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
    { id: 'node-1', label: 'Start Trigger', position: { x: 120, y: 180 }, width: 160, height: 64 },
    { id: 'node-2', label: 'Transform Data', position: { x: 420, y: 180 }, width: 160, height: 64 },
  ],
  edges: [{ id: 'edge-1', sourceId: 'node-1', targetId: 'node-2' }],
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

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [viewport, setViewport] = useState<Viewport>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      return getFitViewport(
        INITIAL_GRAPH.nodes,
        window.innerWidth,
        window.innerHeight
      );
    }
    return { x: 0, y: 0, zoom: 1 };
  });
  const [selection, setSelection] = useState<Selection>(null);
  const dragSnapshotRef = useRef<GraphState | null>(null);

  const handleNodeDragStart = () => {
    dragSnapshotRef.current = graph;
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
    if (didMove && dragSnapshotRef.current) {
      commitSnapshot(dragSnapshotRef.current);
    }
    dragSnapshotRef.current = null;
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

  const handleAddNode = () => {
    const nextNumber = graph.nodes.length + 1;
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

    setGraph((prev) => ({
      ...prev,
      nodes: [...prev.nodes, newNode],
    }));
  };

  const handleRenameNode = (nodeId: string, label: string) => {
    setGraph((prev) => ({
      ...prev,
      nodes: prev.nodes.map((node) =>
        node.id === nodeId ? { ...node, label } : node
      ),
    }));
  };

  const handleDeleteSelected = useCallback(() => {
    if (!selection) return;

    setGraph((prev) => {
      if (selection.type === 'node') {
        return {
          nodes: prev.nodes.filter((n) => n.id !== selection.id),
          edges: prev.edges.filter(
            (e) => e.sourceId !== selection.id && e.targetId !== selection.id
          ),
        };
      }

      return {
        ...prev,
        edges: prev.edges.filter((e) => e.id !== selection.id),
      };
    });

    setSelection(null);
  }, [selection, setGraph]);

  const handleSaveFile = () => {
    downloadGraphJson(graph);
  };

  const handleOpenFile = (e: React.ChangeEvent<HTMLInputElement>) => {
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
        setSelection(null);
        setViewport(
          getFitViewport(parsed.nodes, window.innerWidth, window.innerHeight)
        );
      } catch {
        window.alert('Could not read the selected file.');
      }
    };
    reader.readAsText(file);

    // Reset input so opening the same file twice still triggers onChange
    e.target.value = '';
  };

  useEffect(() => {
    saveGraphToStorage(graph);
  }, [graph]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }

      const isMod = e.ctrlKey || e.metaKey;

      if (isMod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (isMod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, selection, handleDeleteSelected]);

  const handleResetView = () => {
    setViewport(
      getFitViewport(graph.nodes, window.innerWidth, window.innerHeight)
    );
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden">
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 p-2 shadow-lg backdrop-blur">
        <button
          onClick={handleAddNode}
          className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-sm font-medium text-slate-950 hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Add Node
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="rounded-lg border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="h-4 w-4" />
        </button>

        <button
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="rounded-lg border border-slate-700 p-1.5 text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <button
          onClick={handleDeleteSelected}
          disabled={!selection}
          title="Delete selected (Del)"
          aria-label="Delete selected"
          className="rounded-lg border border-slate-700 p-1.5 text-rose-400 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={handleResetView}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          Reset ({Math.round(viewport.zoom * 100)}%)
        </button>

        <div className="h-5 w-px bg-slate-700" />

        <button
          onClick={handleSaveFile}
          title="Save flowchart as JSON"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <Download className="h-4 w-4" />
          <span className="hidden sm:inline">Save</span>
        </button>

        <button
          onClick={() => fileInputRef.current?.click()}
          title="Open saved JSON flowchart"
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-800"
        >
          <FolderOpen className="h-4 w-4" />
          <span className="hidden sm:inline">Open</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleOpenFile}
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
    </div>
  );
}