import type { WorkspaceLayout } from "./types";

const KEY = "deskcraft-layout-v1";
export const readLayout = (): WorkspaceLayout | null => {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) as WorkspaceLayout : null; } catch { return null; }
};
export const writeLayout = (layout: WorkspaceLayout) => { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch { /* private browsing can deny storage */ } };
