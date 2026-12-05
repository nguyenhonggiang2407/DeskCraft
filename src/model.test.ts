import { describe, expect, it } from "vitest";
import { ROOM, TEMPLATES } from "./data";
import { normalizeImported, snap, validateItem } from "./model";

describe("DeskCraft layout model", () => {
  it("snaps to the nearest room grid", () => { expect(snap(31)).toBe(40); expect(snap(29)).toBe(20); expect(snap(100, 10)).toBe(100); });
  it("flags overlaps and room boundaries", () => {
    const [first, second] = TEMPLATES["calm-corner"].items.slice(0, 2);
    expect(validateItem({ ...first, x: -10 }, [first])).toMatchObject({ outOfBounds: true });
    expect(validateItem({ ...second, x: first.x, y: first.y }, [first, second]).overlaps).toContain(first.id);
    expect(ROOM.width).toBe(1000);
  });
  it("accepts a safe layout export and rejects unknown versions", () => {
    const imported = normalizeImported({ version: 1, name: "Test room", items: [] });
    expect(imported.name).toBe("Test room");
    expect(() => normalizeImported({ version: 2, items: [] })).toThrow(/v1/);
  });
});
