export type ItemKind = "desk" | "chair" | "shelf" | "plant" | "lamp";

export type DeskItem = {
  id: string;
  kind: ItemKind;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  color: string;
};

export type WorkspaceLayout = {
  version: 1;
  name: string;
  items: DeskItem[];
};

export type LibraryDefinition = {
  kind: ItemKind;
  label: string;
  description: string;
  color: string;
  width: number;
  height: number;
};

export type Validation = {
  outOfBounds: boolean;
  overlaps: string[];
};
