import { normalizeImported } from "./model";
import type { WorkspaceLayout } from "./types";
export const STORAGE_KEY = "deskcraft-layout-v1";
export function readLayout(): {
  layout: WorkspaceLayout | null;
  error: string | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return {
      layout: raw ? normalizeImported(JSON.parse(raw)) : null,
      error: null,
    };
  } catch {
    return {
      layout: null,
      error:
        "Saved layout could not be loaded. A sample is open; your stored data is unchanged until you edit or choose a layout.",
    };
  }
}
export function writeLayout(layout: WorkspaceLayout): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    return true;
  } catch {
    return false;
  }
}
