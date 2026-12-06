import { LIBRARY, ROOM } from "./data";
import type { DeskItem, ItemKind, Validation, WorkspaceLayout } from "./types";
export const MAX_ITEMS = 80;
export const SIZE = { min: 80, maxWidth: 500, maxHeight: 400 };
export type Point = { x: number; y: number };
export const snap = (value: number, grid: number = ROOM.grid) =>
  Math.round(value / grid) * grid;
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
export const angle = (value: number) => ((value % 360) + 360) % 360;
export const makeItem = (kind: ItemKind): DeskItem => {
  const definition = LIBRARY.find((entry) => entry.kind === kind)!;
  return {
    id: `${kind}-${crypto.randomUUID()}`,
    kind,
    name: definition.label,
    color: definition.color,
    width: definition.width,
    height: definition.height,
    x: snap((ROOM.width - definition.width) / 2),
    y: snap((ROOM.height - definition.height) / 2),
    rotation: 0,
  };
};
export function corners(item: DeskItem): Point[] {
  const rad = (item.rotation * Math.PI) / 180,
    cos = Math.cos(rad),
    sin = Math.sin(rad);
  const cx = item.x + item.width / 2,
    cy = item.y + item.height / 2;
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) => {
    const x = (sx * item.width) / 2,
      y = (sy * item.height) / 2;
    return { x: cx + x * cos - y * sin, y: cy + x * sin + y * cos };
  });
}
export function overlaps(a: DeskItem, b: DeskItem): boolean {
  const one = corners(a),
    two = corners(b);
  const axes = [one, two].flatMap((points) =>
    [0, 1].map((index) => ({
      x: -(points[index + 1].y - points[index].y),
      y: points[index + 1].x - points[index].x,
    })),
  );
  return axes.every((axis) => {
    const p = one.map((point) => point.x * axis.x + point.y * axis.y),
      q = two.map((point) => point.x * axis.x + point.y * axis.y);
    return (
      Math.max(...p) > Math.min(...q) + 1e-6 &&
      Math.max(...q) > Math.min(...p) + 1e-6
    );
  });
}
export const validateItem = (item: DeskItem, all: DeskItem[]): Validation => ({
  outOfBounds: corners(item).some(
    (p) =>
      p.x < -1e-6 ||
      p.y < -1e-6 ||
      p.x > ROOM.width + 1e-6 ||
      p.y > ROOM.height + 1e-6,
  ),
  overlaps: all
    .filter((other) => other.id !== item.id && overlaps(item, other))
    .map((other) => other.id),
});
export function resizeFromCenter(item: DeskItem, delta: Point): DeskItem {
  const rad = (item.rotation * Math.PI) / 180;
  const dx = delta.x * Math.cos(rad) + delta.y * Math.sin(rad),
    dy = -delta.x * Math.sin(rad) + delta.y * Math.cos(rad);
  const width = clamp(item.width + 2 * dx, SIZE.min, SIZE.maxWidth),
    height = clamp(item.height + 2 * dy, SIZE.min, SIZE.maxHeight);
  return {
    ...item,
    x: item.x + (item.width - width) / 2,
    y: item.y + (item.height - height) / 2,
    width,
    height,
  };
}
export function normalizeImported(value: unknown): WorkspaceLayout {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("The JSON must be a layout object.");
  const input = value as Record<string, unknown>;
  if (input.version !== 1 || !Array.isArray(input.items))
    throw new Error("Use a DeskCraft layout v1 JSON file.");
  if (input.items.length > MAX_ITEMS)
    throw new Error(`A layout can contain up to ${MAX_ITEMS} objects.`);
  const text = (value: unknown, label: string) => {
    if (typeof value !== "string" || !value.trim() || value.length > 80)
      throw new Error(`${label} must be text between 1 and 80 characters.`);
    return value.trim();
  };
  const ids = new Set<string>();
  const items = input.items.map((entry: unknown): DeskItem => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry))
      throw new Error("Each object must have position, size and type fields.");
    const item = entry as Record<string, unknown>;
    const kind = LIBRARY.find(
      (definition) => definition.kind === item.kind,
    )?.kind;
    if (!kind) throw new Error("One object has an unknown type.");
    const id = text(item.id, "Object ID");
    if (!/^[\w-]+$/.test(id) || ids.has(id))
      throw new Error(
        "Object IDs must be unique letters, numbers, underscores or hyphens.",
      );
    ids.add(id);
    const number = (key: string, min: number, max: number) => {
      const val = item[key];
      if (
        typeof val !== "number" ||
        !Number.isFinite(val) ||
        val < min ||
        val > max
      )
        throw new Error(
          `Invalid ${key}: use a number between ${min} and ${max}.`,
        );
      return val;
    };
    if (typeof item.color !== "string" || !/^#[a-f0-9]{6}$/i.test(item.color))
      throw new Error("Object colors must use a six-digit hex color.");
    return {
      id,
      kind,
      name: text(item.name, "Object name"),
      color: item.color,
      x: number("x", -ROOM.width * 2, ROOM.width * 3),
      y: number("y", -ROOM.height * 2, ROOM.height * 3),
      width: number("width", SIZE.min, SIZE.maxWidth),
      height: number("height", SIZE.min, SIZE.maxHeight),
      rotation: angle(number("rotation", -3600, 3600)),
    };
  });
  return { version: 1, name: text(input.name, "Layout name"), items };
}
