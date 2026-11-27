import { useCallback, useState } from 'react';

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

const MAX_HISTORY = 50;

export function useHistory<T>(initialPresent: T) {
  const [history, setHistory] = useState<HistoryState<T>>({
    past: [],
    present: initialPresent,
    future: [],
  });

  // Push current state to past and apply a new state
  const set = useCallback((updater: (prev: T) => T) => {
    setHistory((curr) => {
      const nextPresent = updater(curr.present);
      if (nextPresent === curr.present) return curr;

      const nextPast = [...curr.past, curr.present].slice(-MAX_HISTORY);
      return {
        past: nextPast,
        present: nextPresent,
        future: [],
      };
    });
  }, []);

  // Update present without recording a history step (used during live dragging)
  const setSilent = useCallback((updater: (prev: T) => T) => {
    setHistory((curr) => ({
      ...curr,
      present: updater(curr.present),
    }));
  }, []);

  // Record a previously captured snapshot (used once a drag finishes)
  const commitSnapshot = useCallback((snapshot: T) => {
    setHistory((curr) => ({
      past: [...curr.past, snapshot].slice(-MAX_HISTORY),
      present: curr.present,
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    setHistory((curr) => {
      if (curr.past.length === 0) return curr;

      const previous = curr.past[curr.past.length - 1];
      return {
        past: curr.past.slice(0, -1),
        present: previous,
        future: [curr.present, ...curr.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((curr) => {
      if (curr.future.length === 0) return curr;

      const next = curr.future[0];
      return {
        past: [...curr.past, curr.present],
        present: next,
        future: curr.future.slice(1),
      };
    });
  }, []);

  return {
    state: history.present,
    set,
    setSilent,
    commitSnapshot,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}