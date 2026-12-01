import React, { useEffect, useState } from 'react';
import { FolderOpen, Save, Trash2, X } from 'lucide-react';
import type { GraphState } from '../types/graph';
import {
  deleteFlowFromServer,
  fetchFlowById,
  fetchFlows,
  saveFlowToServer,
  type FlowSummary,
} from '../utils/api';

interface SavedFlowsModalProps {
  isOpen: boolean;
  currentGraph: GraphState;
  activeFlowId: string | null;
  activeFlowName: string;
  onClose: () => void;
  onLoadFlow: (flow: { id: string; name: string; graph: GraphState }) => void;
  onSaved: (flow: { id: string; name: string }) => void;
}

export const SavedFlowsModal: React.FC<SavedFlowsModalProps> = ({
  isOpen,
  currentGraph,
  activeFlowId,
  activeFlowName,
  onClose,
  onLoadFlow,
  onSaved,
}) => {
  const [flows, setFlows] = useState<FlowSummary[]>([]);
  const [name, setName] = useState(activeFlowName || 'Untitled Flowchart');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(activeFlowName || 'Untitled Flowchart');
    setError(null);
    setLoading(true);

    fetchFlows()
      .then(setFlows)
      .catch(() => setError('Backend offline. Start server on port 4000.'))
      .finally(() => setLoading(false));
  }, [isOpen, activeFlowName]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setError(null);
      const saved = await saveFlowToServer(
        name.trim(),
        currentGraph,
        activeFlowId ?? undefined
      );
      onSaved({ id: saved.id, name: saved.name });
      const updatedList = await fetchFlows();
      setFlows(updatedList);
    } catch {
      setError('Could not save flowchart to server.');
    }
  };

  const handleOpen = async (id: string) => {
    try {
      setError(null);
      const full = await fetchFlowById(id);
      onLoadFlow({
        id: full.id,
        name: full.name,
        graph: { nodes: full.nodes, edges: full.edges },
      });
      onClose();
    } catch {
      setError('Could not load selected flowchart.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setError(null);
      await deleteFlowFromServer(id);
      setFlows((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Could not delete flowchart.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-100">
            Saved Flowcharts
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mb-5 flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Flowchart name..."
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            className="flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        </form>

        {error && (
          <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}

        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-400">
              Loading saved diagrams...
            </p>
          ) : flows.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No saved flowcharts yet. Save your current canvas above.
            </p>
          ) : (
            flows.map((flow) => (
              <div
                key={flow.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-100">
                    {flow.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {flow.nodeCount} nodes · {flow.edgeCount} edges
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpen(flow.id)}
                    title="Open flowchart"
                    className="flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open
                  </button>
                  <button
                    onClick={() => handleDelete(flow.id)}
                    title="Delete saved flowchart"
                    aria-label={`Delete ${flow.name}`}
                    className="rounded-lg border border-slate-700 p-1.5 text-rose-400 hover:bg-rose-950/50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};