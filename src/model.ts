import { LIBRARY, ROOM } from "./data";
import type { DeskItem, ItemKind, Validation, WorkspaceLayout } from "./types";

export const snap = (value: number, grid: number = ROOM.grid) => Math.round(value / grid) * grid;

export const makeItem = (kind: ItemKind, index: number): DeskItem => {
  const definition = LIBRARY.find((entry) => entry.kind === kind)!;
  return {
    id: `${kind}-${Date.now()}-${index}`,
    kind,
    name: definition.label,
    x: snap(ROOM.width / 2 - definition.width / 2),
    y: snap(ROOM.height / 2 - definition.height / 2),
    width: definition.width,
    height: definition.height,
    rotation: 0,
    color: definition.color,
  };
};

const bounds = (item: DeskItem) => {
  const angle = Math.abs((item.rotation % 180) * Math.PI / 180);
  const rotatedWidth = Math.abs(item.width * Math.cos(angle)) + Math.abs(item.height * Math.sin(angle));
  const rotatedHeight = Math.abs(item.width * Math.sin(angle)) + Math.abs(item.height * Math.cos(angle));
  return { left: item.x - (rotatedWidth - item.width) / 2, right: item.x + item.width + (rotatedWidth - item.width) / 2, top: item.y - (rotatedHeight - item.height) / 2, bottom: item.y + item.height + (rotatedHeight - item.height) / 2 };
};

const intersects = (a: ReturnType<typeof bounds>, b: ReturnType<typeof bounds>) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export const validateItem = (item: DeskItem, all: DeskItem[]): Validation => {
  const own = bounds(item);
  const outOfBounds = own.left < 0 || own.top < 0 || own.right > ROOM.width || own.bottom > ROOM.height;
  const overlaps = all.filter((candidate) => candidate.id !== item.id && intersects(own, bounds(candidate))).map((candidate) => candidate.id);
  return { outOfBounds, overlaps };
};

export const validateLayout = (layout: WorkspaceLayout) => new Map(layout.items.map((item) => [item.id, validateItem(item, layout.items)]));

export const normalizeImported = (value: unknown): WorkspaceLayout => {
  if (!value || typeof value !== "object") throw new Error("The JSON must be an object.");
  const candidate = value as Partial<WorkspaceLayout>;
  if (candidate.version !== 1 || !Array.isArray(candidate.items)) throw new Error("This is not a DeskCraft layout v1 file.");
  if (candidate.items.length > 80) throw new Error("A layout can contain up to 80 objects.");
  const validKinds: ItemKind[] = ["desk", "chair", "shelf", "plant", "lamp"];
  const items = candidate.items.map((item) => {
    if (!item || typeof item !== "object" || !validKinds.includes((item as DeskItem).kind)) throw new Error("One object has an unknown type.");
    const value = item as DeskItem;
    const number = (key: keyof DeskItem) => typeof value[key] === "number" && Number.isFinite(value[key]);
    if (!["x", "y", "width", "height", "rotation"].every((key) => number(key as keyof DeskItem))) throw new Error("Every object needs numeric position and size values.");
    return { ...value, id: String(value.id || crypto.randomUUID()), name: String(value.name || value.kind), color: String(value.color || "#8b7b68") };
  });
  return { version: 1, name: String(candidate.name || "Imported room"), items };
};
