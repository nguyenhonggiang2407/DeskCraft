import type { WorkspaceLayout } from "./types";
export type HistoryState = {
  past: WorkspaceLayout[];
  present: WorkspaceLayout;
  future: WorkspaceLayout[];
};
export const sameLayout = (a: WorkspaceLayout, b: WorkspaceLayout) =>
  JSON.stringify(a) === JSON.stringify(b);
export const commit = (
  state: HistoryState,
  next: WorkspaceLayout,
): HistoryState =>
  sameLayout(state.present, next)
    ? state
    : {
        past: [...state.past, state.present].slice(-50),
        present: next,
        future: [],
      };
export const undo = (state: HistoryState): HistoryState =>
  !state.past.length
    ? state
    : {
        past: state.past.slice(0, -1),
        present: state.past.at(-1)!,
        future: [state.present, ...state.future],
      };
export const redo = (state: HistoryState): HistoryState =>
  !state.future.length
    ? state
    : {
        past: [...state.past, state.present].slice(-50),
        present: state.future[0],
        future: state.future.slice(1),
      };
