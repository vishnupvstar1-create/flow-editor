import React from 'react';
import { Trash2, X } from 'lucide-react';
import type { FlowNode, NodeType } from '../types/graph';

interface NodeInspectorPanelProps {
  node: FlowNode;
  onUpdateNode: (
    nodeId: string,
    updates: Partial<Pick<FlowNode, 'label' | 'nodeType' | 'description' | 'color'>>
  ) => void;
  onDeleteNode: () => void;
  onClose: () => void;
}

const NODE_TYPES: { id: NodeType; label: string }[] = [
  { id: 'trigger', label: 'Trigger' },
  { id: 'action', label: 'Action' },
  { id: 'condition', label: 'Condition' },
  { id: 'output', label: 'Output' },
];

const ACCENT_COLORS = [
  { label: 'Sky', value: '#38bdf8' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Purple', value: '#a855f7' },
  { label: 'Rose', value: '#f43f5e' },
];

export const NodeInspectorPanel: React.FC<NodeInspectorPanelProps> = ({
  node,
  onUpdateNode,
  onDeleteNode,
  onClose,
}) => {
  const activeType = node.nodeType ?? 'action';
  const activeColor = node.color ?? '#38bdf8';

  return (
    <aside
      data-testid="node-inspector"
      className="fixed inset-x-3 bottom-3 z-20 rounded-2xl border border-slate-800 bg-slate-900/95 p-4 shadow-2xl backdrop-blur md:inset-x-auto md:top-3 md:right-3 md:bottom-auto md:w-80"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
          Node Properties
        </span>
        <button
          onClick={onClose}
          aria-label="Close inspector"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Title
          </label>
          <input
            type="text"
            value={node.label}
            onChange={(e) => onUpdateNode(node.id, { label: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 outline-none focus:border-sky-400"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Node Type
          </label>
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-950 p-1">
            {NODE_TYPES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onUpdateNode(node.id, { nodeType: item.id })}
                className={`rounded-md py-1 text-xs font-medium transition-colors ${
                  activeType === item.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">Accent Color</span>
          <div className="flex items-center gap-1.5">
            {ACCENT_COLORS.map((swatch) => (
              <button
                key={swatch.value}
                type="button"
                aria-label={swatch.label}
                onClick={() => onUpdateNode(node.id, { color: swatch.value })}
                style={{ backgroundColor: swatch.value }}
                className={`h-5 w-5 rounded-full border-2 transition-transform ${
                  activeColor === swatch.value
                    ? 'scale-110 border-white'
                    : 'border-transparent'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Description / Payload
          </label>
          <textarea
            rows={2}
            value={node.description ?? ''}
            onChange={(e) =>
              onUpdateNode(node.id, { description: e.target.value })
            }
            placeholder="Add step notes, API endpoint, or condition..."
            className="w-full resize-none rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-sky-400"
          />
        </div>

        <button
          type="button"
          onClick={onDeleteNode}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Node
        </button>
      </div>
    </aside>
  );
};