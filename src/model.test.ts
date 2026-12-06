import { afterEach, describe, expect, it, vi } from "vitest";
import { ROOM, TEMPLATES } from "./data";
import {
  corners,
  normalizeImported,
  overlaps,
  resizeFromCenter,
  snap,
  validateItem,
} from "./model";
import { commit, redo, undo } from "./history";
import { readLayout, STORAGE_KEY, writeLayout } from "./storage";
import type { HistoryState } from "./history";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("DeskCraft layout model", () => {
  it("snaps to the nearest room grid", () => {
    expect(snap(31)).toBe(40);
    expect(snap(29)).toBe(20);
    expect(snap(100, 10)).toBe(100);
  });
  it("flags overlaps and room boundaries", () => {
    const [first, second] = TEMPLATES["calm-corner"].items.slice(0, 2);
    expect(validateItem({ ...first, x: -10 }, [first])).toMatchObject({
      outOfBounds: true,
    });
    expect(
      validateItem({ ...second, x: first.x, y: first.y }, [first, second])
        .overlaps,
    ).toContain(first.id);
    expect(ROOM.width).toBe(1000);
  });
  it("accepts a safe layout export and rejects unknown versions", () => {
    const imported = normalizeImported({
      version: 1,
      name: "Test room",
      items: [],
    });
    expect(imported.name).toBe("Test room");
    expect(() => normalizeImported({ version: 2, items: [] })).toThrow(/v1/);
  });
  it("keeps touching objects clear but detects a true intersection", () => {
    const a = {
      ...TEMPLATES["calm-corner"].items[0],
      x: 100,
      y: 100,
      rotation: 0,
    };
    const b = { ...a, id: "other", x: 380 };
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(a, { ...b, x: 379 })).toBe(true);
  });
  it("avoids false warnings from overlapping bounding boxes of rotated objects", () => {
    const a = {
      ...TEMPLATES["calm-corner"].items[0],
      x: 200,
      y: 200,
      width: 280,
      height: 80,
      rotation: 45,
    };
    const b = { ...a, id: "other", x: 120, y: 280 };
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(a, { ...b, x: 200, y: 200 })).toBe(true);
  });
  it("checks rotated corners against room bounds", () => {
    const item = {
      ...TEMPLATES["calm-corner"].items[0],
      x: 0,
      y: 0,
      rotation: 45,
    };
    expect(corners(item)).toHaveLength(4);
    expect(validateItem(item, [item]).outOfBounds).toBe(true);
  });
  it("resizes in local axes and preserves the center of a rotated object", () => {
    const item = { ...TEMPLATES["calm-corner"].items[0], rotation: 90 };
    const resized = resizeFromCenter(item, { x: 20, y: 10 });
    expect(resized.width).toBeCloseTo(item.width + 20);
    expect(resized.height).toBeCloseTo(item.height - 40);
    expect(resized.x + resized.width / 2).toBeCloseTo(item.x + item.width / 2);
    expect(resized.y + resized.height / 2).toBeCloseTo(
      item.y + item.height / 2,
    );
  });
  it("clamps resize limits", () => {
    const item = TEMPLATES["calm-corner"].items[0];
    expect(resizeFromCenter(item, { x: -10000, y: -10000 })).toMatchObject({
      width: 80,
      height: 80,
    });
    expect(resizeFromCenter(item, { x: 10000, y: 10000 })).toMatchObject({
      width: 500,
      height: 400,
    });
  });
  it("rejects duplicate IDs, unsafe colors, invalid sizes and coordinates", () => {
    const layout = TEMPLATES["calm-corner"];
    expect(() =>
      normalizeImported({
        ...layout,
        items: [layout.items[0], layout.items[0]],
      }),
    ).toThrow(/unique/);
    for (const patch of [
      { width: -1 },
      { height: NaN },
      { x: Infinity },
      { color: "url(https://example.test/asset)" },
      { name: {} },
      { kind: "unknown" },
    ]) {
      expect(() =>
        normalizeImported({
          ...layout,
          items: [{ ...layout.items[0], ...patch }],
        }),
      ).toThrow();
    }
    expect(() =>
      normalizeImported({
        ...layout,
        items: Array.from({ length: 81 }, (_, i) => ({
          ...layout.items[0],
          id: `item-${i}`,
        })),
      }),
    ).toThrow(/80/);
  });
  it("whitelists imported fields and normalizes negative rotation", () => {
    const layout = TEMPLATES["calm-corner"];
    const result = normalizeImported({
      ...layout,
      items: [{ ...layout.items[0], rotation: -15, extra: "ignored" }],
    });
    expect(result.items[0].rotation).toBe(345);
    expect(result.items[0]).not.toHaveProperty("extra");
  });
  it("undoes an operation and clears redo after a new edit", () => {
    const start: HistoryState = {
      past: [],
      present: TEMPLATES["calm-corner"],
      future: [],
    };
    const next = { ...start.present, name: "Changed" };
    const edited = commit(start, next),
      back = undo(edited);
    expect(back.present).toEqual(start.present);
    expect(redo(back).present).toEqual(next);
    expect(commit(back, { ...start.present, name: "New edit" }).future).toEqual(
      [],
    );
    expect(commit(start, start.present)).toBe(start);
  });
  it("keeps a bounded history", () => {
    let state: HistoryState = {
      past: [],
      present: TEMPLATES["calm-corner"],
      future: [],
    };
    for (let i = 0; i < 70; i++)
      state = commit(state, { ...state.present, name: `Room ${i}` });
    expect(state.past).toHaveLength(50);
  });
  it("roundtrips local storage and leaves corrupt saved data intact", () => {
    expect(writeLayout(TEMPLATES["calm-corner"])).toBe(true);
    expect(readLayout().layout).toEqual(
      normalizeImported(TEMPLATES["calm-corner"]),
    );
    localStorage.setItem(STORAGE_KEY, "{broken");
    expect(readLayout()).toMatchObject({
      layout: null,
      error: expect.any(String),
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe("{broken");
  });
  it("reports storage failure instead of pretending to save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota", "QuotaExceededError");
    });
    expect(writeLayout(TEMPLATES["calm-corner"])).toBe(false);
  });
});
