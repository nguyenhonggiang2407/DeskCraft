import type { DeskItem, LibraryDefinition, WorkspaceLayout } from "./types";

export const ROOM = { width: 1000, height: 640, grid: 20 } as const;

export const LIBRARY: LibraryDefinition[] = [
  {
    kind: "desk",
    label: "Desk",
    description: "A steady place to focus",
    color: "#d8a46e",
    width: 280,
    height: 130,
  },
  {
    kind: "chair",
    label: "Chair",
    description: "Comfort for longer sessions",
    color: "#6f8e9a",
    width: 120,
    height: 130,
  },
  {
    kind: "shelf",
    label: "Shelf",
    description: "A vertical home for ideas",
    color: "#8b7b68",
    width: 120,
    height: 230,
  },
  {
    kind: "plant",
    label: "Plant",
    description: "A little green reset",
    color: "#759b70",
    width: 110,
    height: 110,
  },
  {
    kind: "lamp",
    label: "Lamp",
    description: "Warm light for deep work",
    color: "#d6b45d",
    width: 100,
    height: 150,
  },
];

const item = (
  id: string,
  kind: DeskItem["kind"],
  name: string,
  x: number,
  y: number,
  rotation = 0,
): DeskItem => {
  const definition = LIBRARY.find((entry) => entry.kind === kind)!;
  return {
    id,
    kind,
    name,
    x,
    y,
    width: definition.width,
    height: definition.height,
    rotation,
    color: definition.color,
  };
};

export const TEMPLATES: Record<string, WorkspaceLayout> = {
  "calm-corner": {
    version: 1,
    name: "Calm corner",
    items: [
      item("desk-main", "desk", "Main desk", 260, 250),
      item("chair-main", "chair", "Task chair", 350, 430),
      item("shelf-main", "shelf", "Book shelf", 760, 140),
      item("plant-main", "plant", "Window plant", 90, 470),
      item("lamp-main", "lamp", "Desk lamp", 555, 150, -8),
    ],
  },
  "creative-studio": {
    version: 1,
    name: "Creative studio",
    items: [
      item("desk-main", "desk", "Wide desk", 170, 260, -2),
      item("chair-main", "chair", "Studio chair", 430, 440),
      item("shelf-main", "shelf", "Tool shelf", 760, 110),
      item("plant-main", "plant", "Soft plant", 75, 105),
      item("lamp-main", "lamp", "Task lamp", 580, 180, 7),
      item("plant-small", "plant", "Small plant", 705, 445),
    ],
  },
};

export const blankLayout = (): WorkspaceLayout => ({
  version: 1,
  name: "Untitled room",
  items: [],
});

export const cloneLayout = (layout: WorkspaceLayout): WorkspaceLayout =>
  JSON.parse(JSON.stringify(layout)) as WorkspaceLayout;
