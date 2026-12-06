/// <reference types="node" />
import {
  test,
  expect,
  type Download,
  type CDPSession,
  type Locator,
  type Page,
} from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";

type Item = {
  id: string;
  kind: "desk" | "chair" | "shelf" | "plant" | "lamp";
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  color: string;
};
type Layout = { version: 1; name: string; items: Item[] };
type Point = { x: number; y: number };
const STORAGE_KEY = "deskcraft-layout-v1";
const touchSessions = new WeakMap<Page, CDPSession>();
const desk: Item = {
  id: "test-desk",
  kind: "desk",
  name: "Test desk",
  x: 220,
  y: 180,
  width: 240,
  height: 140,
  rotation: 0,
  color: "#d8a46e",
};
const fixture = (
  items: Item[] = [{ ...desk }],
  name = "Interaction room",
): Layout => ({ version: 1, name, items });
const mobile = (page: Page) => (page.viewportSize()?.width ?? 1440) <= 800;
const item = (page: Page, id = desk.id) =>
  page.locator(`[data-item-id="${id}"]`);
const canvas = (page: Page) =>
  page.getByRole("application", { name: "DeskCraft room canvas" });

async function activate(page: Page, target: Locator) {
  if (test.info().project.use.hasTouch) await target.tap();
  else await target.click();
}
async function openLibrary(page: Page) {
  if (
    mobile(page) &&
    !(await page
      .getByRole("button", { name: "Close library", exact: true })
      .isVisible())
  )
    await activate(
      page,
      page.getByRole("button", { name: "Open library", exact: true }),
    );
}
async function openInspector(page: Page) {
  if (
    mobile(page) &&
    !(await page
      .getByRole("button", { name: "Close inspector", exact: true })
      .isVisible())
  )
    await activate(
      page,
      page.getByRole("button", { name: "Open inspector", exact: true }),
    );
}
async function closeInspector(page: Page) {
  if (
    mobile(page) &&
    (await page
      .getByRole("button", { name: "Close inspector", exact: true })
      .isVisible())
  )
    await activate(
      page,
      page.getByRole("button", { name: "Close inspector", exact: true }),
    );
}
async function upload(
  page: Page,
  contents: unknown,
  name = "test-layout.json",
) {
  const chooser = page.waitForEvent("filechooser");
  await activate(
    page,
    page.getByRole("button", { name: /^Import(?: JSON)?$/ }),
  );
  await (
    await chooser
  ).setFiles({
    name,
    mimeType: "application/json",
    buffer: Buffer.from(
      typeof contents === "string" ? contents : JSON.stringify(contents),
    ),
  });
}
async function load(page: Page, layout = fixture()) {
  await upload(page, layout);
  await expect(page.locator(".canvas-toolbar .kicker")).toHaveText(layout.name);
  await expect(page.locator("[data-item-id]")).toHaveCount(layout.items.length);
  for (const entry of layout.items)
    await expectGeometry(item(page, entry.id), entry);
}
async function geometry(target: Locator) {
  const entries = await Promise.all(
    ["x", "y", "width", "height", "rotation"].map(
      async (key) =>
        [key, Number(await target.getAttribute(`data-${key}`))] as const,
    ),
  );
  return Object.fromEntries(entries) as Pick<
    Item,
    "x" | "y" | "width" | "height" | "rotation"
  >;
}
async function expectGeometry(target: Locator, expected: Partial<Item>) {
  for (const key of ["x", "y", "width", "height", "rotation"] as const)
    if (expected[key] !== undefined)
      await expect
        .poll(async () => (await geometry(target))[key])
        .toBeCloseTo(expected[key]!, 0);
}
// Evaluations only read state and geometry; all edits use the visible UI or native input.
async function screenPoint(page: Page, point: Point): Promise<Point> {
  return canvas(page).evaluate((element, value) => {
    const matrix = (element as SVGSVGElement).getScreenCTM();
    if (!matrix) throw new Error("Room has no screen transform");
    const result = new DOMPoint(value.x, value.y).matrixTransform(matrix);
    return { x: result.x, y: result.y };
  }, point);
}
async function renderedCenter(target: Locator): Promise<Point> {
  return target.evaluate((element) => {
    const matrix = (element as SVGGElement).getScreenCTM();
    if (!matrix) throw new Error("Object has no screen transform");
    const point = new DOMPoint(
      Number(element.getAttribute("data-width")) / 2,
      Number(element.getAttribute("data-height")) / 2,
    ).matrixTransform(matrix);
    return { x: point.x, y: point.y };
  });
}
async function clickPoint(page: Page, point: Point) {
  if (test.info().project.use.hasTouch)
    await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}
async function center(target: Locator): Promise<Point> {
  const box = await target.boundingBox();
  if (!box) throw new Error("The pointer target is not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function pointer(page: Page, start: Point) {
  let session: CDPSession | null = null;
  if (test.info().project.use.hasTouch) {
    session =
      touchSessions.get(page) ?? (await page.context().newCDPSession(page));
    touchSessions.set(page, session);
  }
  if (session)
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ ...start, id: 1, radiusX: 2, radiusY: 2, force: 1 }],
    });
  else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
  }
  return {
    async move(to: Point) {
      if (session)
        await session.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ ...to, id: 1, radiusX: 2, radiusY: 2, force: 1 }],
        });
      else await page.mouse.move(to.x, to.y, { steps: 5 });
    },
    async end() {
      if (session) {
        await session.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
      } else await page.mouse.up();
      // Keep the protocol session alive for the page and wait for the UI to
      // finish the gesture before sending another native tap.
      await expect(canvas(page)).toHaveAttribute("data-interacting", "none");
    },
  };
}
async function bytes(download: Download) {
  const file = await download.path();
  if (!file) throw new Error("The browser did not save the download");
  return readFile(file);
}
async function exportJson(page: Page): Promise<Layout> {
  const pending = page.waitForEvent("download");
  await activate(
    page,
    page.getByRole("button", { name: /^(?:Export )?JSON$/ }),
  );
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  return JSON.parse((await bytes(download)).toString("utf8")) as Layout;
}
async function saved(page: Page, expected: Layout) {
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || "null"),
        STORAGE_KEY,
      ),
    )
    .toEqual(expected);
  await expect(page.locator(".save-state")).toContainText(/saved/i);
}
async function evidence(page: Page, filename: string) {
  if (process.env.CAPTURE_EVIDENCE === "1") {
    await expect(page.locator(".save-state")).toContainText(/saved/i);
    await page.screenshot({
      path: path.join("docs", "screenshots", filename),
      fullPage: true,
      animations: "disabled",
    });
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(
    page.getByRole("heading", { name: "DeskCraft", exact: true }),
  ).toBeVisible();
});

test("loads both templates and lets Undo and Redo restore their actual contents", async ({
  page,
}) => {
  await openLibrary(page);
  await activate(page, page.getByRole("button", { name: /Creative studio/ }));
  await expect(page.locator(".canvas-toolbar .kicker")).toHaveText(
    "Creative studio",
  );
  await expect(page.locator("[data-item-id]")).toHaveCount(6);
  const creative = await exportJson(page);
  expect(creative.items.map((entry) => [entry.name, entry.x, entry.y])).toEqual(
    [
      ["Wide desk", 170, 260],
      ["Studio chair", 430, 440],
      ["Tool shelf", 760, 110],
      ["Soft plant", 75, 105],
      ["Task lamp", 580, 180],
      ["Small plant", 705, 445],
    ],
  );
  await openLibrary(page);
  await activate(page, page.getByRole("button", { name: /Calm corner/ }));
  await expect(page.locator("[data-item-id]")).toHaveCount(5);
  expect(
    (await exportJson(page)).items.map((entry) => [
      entry.name,
      entry.x,
      entry.y,
    ]),
  ).toEqual([
    ["Main desk", 260, 250],
    ["Task chair", 350, 430],
    ["Book shelf", 760, 140],
    ["Window plant", 90, 470],
    ["Desk lamp", 555, 150],
  ]);
  await activate(page, page.getByRole("button", { name: "Undo", exact: true }));
  expect(await exportJson(page)).toEqual(creative);
  await activate(page, page.getByRole("button", { name: "Redo", exact: true }));
  await expect(page.locator(".canvas-toolbar .kicker")).toHaveText(
    "Calm corner",
  );
  await evidence(
    page,
    mobile(page) ? "deskcraft-mobile.png" : "deskcraft-desktop.png",
  );
});

test("starts empty and adds every library kind through visible cards and filters", async ({
  page,
}) => {
  await openLibrary(page);
  if (mobile(page)) await evidence(page, "deskcraft-library-mobile.png");
  await activate(
    page,
    page.getByRole("button", { name: "Start with a blank room", exact: true }),
  );
  await expect(page.locator("[data-item-id]")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Add first object", exact: true }),
  ).toBeVisible();
  if (mobile(page)) await evidence(page, "deskcraft-blank-mobile.png");
  await activate(
    page,
    page.getByRole("button", { name: "Add first object", exact: true }),
  );
  if (!mobile(page)) {
    await expect(page.locator("[data-item-id]")).toHaveCount(1);
    await activate(
      page,
      page.getByRole("button", { name: "Undo", exact: true }),
    );
    await expect(page.locator("[data-item-id]")).toHaveCount(0);
  }
  for (const kind of ["desk", "chair", "shelf", "plant", "lamp"] as const) {
    await openLibrary(page);
    const filter = page.getByRole("group", { name: "Filter library" });
    await activate(
      page,
      filter.getByRole("button", {
        name: kind[0].toUpperCase() + kind.slice(1),
        exact: true,
      }),
    );
    await expect(page.locator(".library-card")).toHaveCount(1);
    await activate(page, page.getByTestId(`add-${kind}`));
    if (mobile(page))
      await expect(
        page.getByRole("button", { name: "Close library", exact: true }),
      ).toBeHidden();
    await closeInspector(page);
  }
  const result = await exportJson(page);
  expect(result.items.map((entry) => entry.kind)).toEqual([
    "desk",
    "chair",
    "shelf",
    "plant",
    "lamp",
  ]);
  await expect(page.locator("[aria-pressed=true][data-item-id]")).toHaveCount(
    1,
  );
});

test("selects, edits, duplicates and deletes objects, then restores the autosaved edits", async ({
  page,
}) => {
  await load(page);
  await activate(page, item(page));
  await expect(item(page)).toHaveAttribute("aria-pressed", "true");
  await openInspector(page);
  await page.getByLabel("Object name", { exact: true }).fill("Reading desk");
  await page.getByLabel("Width", { exact: true }).fill("280");
  await page.getByLabel("Height", { exact: true }).fill("180");
  await activate(page, page.getByRole("button", { name: "+15°", exact: true }));
  await expectGeometry(item(page), { width: 280, height: 180, rotation: 15 });
  await activate(
    page,
    page.getByRole("button", { name: "Duplicate", exact: true }),
  );
  await expect(page.locator("[data-item-id]")).toHaveCount(2);
  await expect(page.getByLabel("Object name", { exact: true })).toHaveValue(
    "Reading desk copy",
  );
  await activate(
    page,
    page.getByRole("button", { name: "Delete object", exact: true }),
  );
  await expect(page.locator("[data-item-id]")).toHaveCount(1);
  await closeInspector(page);
  const expected = fixture([
    { ...desk, name: "Reading desk", width: 280, height: 180, rotation: 15 },
  ]);
  await saved(page, expected);
  await page.reload();
  await expectGeometry(item(page), expected.items[0]);
  await activate(page, item(page));
  await openInspector(page);
  await expect(page.getByLabel("Object name", { exact: true })).toHaveValue(
    "Reading desk",
  );
  await closeInspector(page);
  await clickPoint(page, await screenPoint(page, { x: 950, y: 600 }));
  await expect(item(page)).toHaveAttribute("aria-pressed", "false");
});

test("tracks a pointer directly, snaps only on release and records one undoable drag", async ({
  page,
}) => {
  await load(page);
  const motion = await item(page).evaluate((element) => ({
    property: getComputedStyle(element).transitionProperty,
    duration: getComputedStyle(element).transitionDuration,
  }));
  expect(motion.property.split(",").map((value) => value.trim())).toContain(
    "transform",
  );
  expect(
    Math.max(
      ...motion.duration
        .split(",")
        .map(
          (value) =>
            parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000),
        ),
    ),
  ).toBeGreaterThan(0);
  const to = await screenPoint(page, { x: 377, y: 279 });
  const drag = await pointer(page, await screenPoint(page, { x: 340, y: 250 }));
  try {
    await drag.move(to);
    await expect(canvas(page)).toHaveAttribute("data-interacting", "move");
    await expectGeometry(item(page), { x: 257, y: 209 });
    const rendered = await renderedCenter(item(page));
    expect(rendered.x).toBeCloseTo(to.x, 0);
    expect(rendered.y).toBeCloseTo(to.y, 0);
  } finally {
    await drag.end();
  }
  await expect(canvas(page)).toHaveAttribute("data-interacting", "none");
  await expectGeometry(item(page), { x: 260, y: 200 });
  const settled = await screenPoint(page, { x: 380, y: 270 });
  await expect
    .poll(async () => (await renderedCenter(item(page))).x)
    .toBeCloseTo(settled.x, 0);
  await expect
    .poll(async () => (await renderedCenter(item(page))).y)
    .toBeCloseTo(settled.y, 0);
  await activate(page, page.getByRole("button", { name: "Undo", exact: true }));
  await expectGeometry(item(page), desk);
  await activate(page, page.getByRole("button", { name: "Redo", exact: true }));
  await expectGeometry(item(page), { x: 260, y: 200 });
  await saved(page, fixture([{ ...desk, x: 260, y: 200 }]));
  await page.reload();
  await expectGeometry(item(page), { x: 260, y: 200 });
});

test("resizes with the visible pointer handle around a fixed center", async ({
  page,
}) => {
  await load(page);
  await activate(page, item(page));
  const handle = page.locator('[data-handle="resize"]');
  await expect(handle).toHaveAccessibleName("Resize Test desk");
  const from = await center(handle);
  const origin = await screenPoint(page, { x: 0, y: 0 });
  const delta = await screenPoint(page, { x: 47, y: 33 });
  const resize = await pointer(page, from);
  try {
    await resize.move({
      x: from.x + delta.x - origin.x,
      y: from.y + delta.y - origin.y,
    });
    await expect(canvas(page)).toHaveAttribute("data-interacting", "resize");
    const live = await geometry(item(page));
    expect(live.width).toBeCloseTo(334, 0);
    expect(live.height).toBeCloseTo(206, 0);
    expect(live.x + live.width / 2).toBeCloseTo(340, 0);
    expect(live.y + live.height / 2).toBeCloseTo(250, 0);
  } finally {
    await resize.end();
  }
  await expectGeometry(item(page), { x: 170, y: 150, width: 340, height: 200 });
  await activate(page, page.getByRole("button", { name: "Undo", exact: true }));
  await expectGeometry(item(page), desk);
  await activate(page, page.getByRole("button", { name: "Redo", exact: true }));
  await expectGeometry(item(page), { width: 340, height: 200 });
});

test("rotates with the pointer handle and inspector controls", async ({
  page,
}) => {
  await load(page);
  await activate(page, item(page));
  const handle = page.locator('[data-handle="rotate"]');
  await expect(handle).toHaveAccessibleName("Rotate Test desk");
  const from = await center(handle);
  const pivot = await screenPoint(page, { x: 340, y: 250 });
  const vector = { x: from.x - pivot.x, y: from.y - pivot.y };
  const rotate = await pointer(page, from);
  try {
    for (let step = 1; step <= 6; step++) {
      const angle = ((Math.PI / 2) * step) / 6;
      await rotate.move({
        x: pivot.x + vector.x * Math.cos(angle) - vector.y * Math.sin(angle),
        y: pivot.y + vector.x * Math.sin(angle) + vector.y * Math.cos(angle),
      });
    }
    await expect(canvas(page)).toHaveAttribute("data-interacting", "rotate");
    await expectGeometry(item(page), { rotation: 90 });
  } finally {
    await rotate.end();
  }
  await expectGeometry(item(page), { rotation: 90 });
  await openInspector(page);
  await activate(page, page.getByRole("button", { name: "-15°", exact: true }));
  await expectGeometry(item(page), { rotation: 75 });
  await activate(page, page.getByRole("button", { name: "+15°", exact: true }));
  await expectGeometry(item(page), { rotation: 90 });
});

test("reaches objects by keyboard and supports nudge, rotation, deletion and history", async ({
  page,
}) => {
  await load(page);
  for (
    let index = 0;
    index < 40 &&
    !(await item(page).evaluate(
      (element) => element === document.activeElement,
    ));
    index++
  )
    await page.keyboard.press("Tab");
  await expect(item(page)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("r");
  await expectGeometry(item(page), { x: 225, y: 200, rotation: 15 });
  await page.keyboard.press("Delete");
  await expect(page.locator("[data-item-id]")).toHaveCount(0);
  await activate(page, page.getByRole("button", { name: "Undo", exact: true }));
  await expectGeometry(item(page), { x: 225, y: 200, rotation: 15 });
  await activate(page, page.getByRole("button", { name: "Redo", exact: true }));
  await expect(page.locator("[data-item-id]")).toHaveCount(0);
});

test("round-trips the edited JSON and exports a real full-size PNG", async ({
  page,
}) => {
  const layout = fixture(
    [
      { ...desk },
      {
        ...desk,
        id: "test-plant",
        kind: "plant",
        name: "Window plant",
        x: 720,
        y: 420,
        width: 100,
        height: 100,
        color: "#759b70",
      },
    ],
    "Export proof",
  );
  await load(page, layout);
  await activate(page, item(page));
  await openInspector(page);
  await page.getByLabel("Object name", { exact: true }).fill("Exported desk");
  await page.getByLabel("Width", { exact: true }).fill("300");
  await activate(page, page.getByRole("button", { name: "+15°", exact: true }));
  await closeInspector(page);
  const expected = {
    ...layout,
    items: [
      { ...desk, name: "Exported desk", width: 300, rotation: 15 },
      layout.items[1],
    ],
  };
  const exported = await exportJson(page);
  expect(exported).toEqual(expected);
  await load(page, fixture([], "Empty before import"));
  await upload(page, JSON.stringify(exported));
  await expectGeometry(item(page), expected.items[0]);
  expect(await exportJson(page)).toEqual(expected);
  const pending = page.waitForEvent("download");
  await activate(
    page,
    page.getByRole("button", { name: "Export PNG", exact: true }),
  );
  const png = await pending;
  expect(png.suggestedFilename()).toMatch(/\.png$/);
  const contents = await bytes(png);
  expect([...contents.subarray(0, 8)]).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  expect(contents.toString("ascii", 12, 16)).toBe("IHDR");
  expect(contents.readUInt32BE(16)).toBe(2000);
  expect(contents.readUInt32BE(20)).toBe(1280);
  expect(contents.length).toBeGreaterThan(5000);
  const chunks: string[] = [];
  for (let offset = 8; offset < contents.length;) {
    const length = contents.readUInt32BE(offset);
    chunks.push(contents.toString("ascii", offset + 4, offset + 8));
    offset += length + 12;
    expect(offset).toBeLessThanOrEqual(contents.length);
  }
  expect(chunks).toContain("IDAT");
  expect(chunks.at(-1)).toBe("IEND");
});

test("shows placement warnings and rejects invalid imports without losing the layout", async ({
  page,
}) => {
  const overlap = { ...desk, id: "overlap", name: "Overlapping desk", x: 100 };
  await load(page, fixture([{ ...desk, x: -20 }, overlap], "Warning room"));
  await clickPoint(page, await screenPoint(page, { x: 20, y: 230 }));
  await expect(item(page)).toHaveAttribute("aria-pressed", "true");
  await openInspector(page);
  await expect(page.locator(".warning-box")).toContainText(/boundary/);
  await expect(page.locator(".warning-box")).toContainText(/overlaps/);
  await page.getByLabel("X", { exact: true }).fill("440");
  await page.getByLabel("Y", { exact: true }).fill("400");
  await expect(page.locator(".warning-box")).toHaveCount(0);
  await closeInspector(page);
  const before = await exportJson(page);
  for (const invalid of [
    "{ invalid JSON",
    { ...fixture(), version: 2 },
    fixture([{ ...desk }, { ...desk }]),
    fixture([{ ...desk, width: -40 }]),
  ]) {
    await upload(page, invalid, "invalid.json");
    await expect(page.getByRole("alert")).toBeVisible();
    expect(await exportJson(page)).toEqual(before);
    await expect(page.locator("[data-item-id]")).toHaveCount(2);
  }
});

test("honors reduced motion and keeps drawers, focus and gestures usable at 360px", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await load(page);
  await expect(canvas(page)).toHaveAttribute("data-reduced-motion", "true");
  await activate(page, item(page));
  const duration = await item(page).evaluate(
    (element) => getComputedStyle(element).transitionDuration,
  );
  for (const value of duration.split(","))
    expect(
      parseFloat(value) * (value.trim().endsWith("ms") ? 1 : 1000),
    ).toBeLessThanOrEqual(1);
  const drag = await pointer(page, await screenPoint(page, { x: 340, y: 250 }));
  await drag.move(await screenPoint(page, { x: 377, y: 279 }));
  await page.keyboard.press("Escape");
  await drag.end();
  await expectGeometry(item(page), desk);
  await expect(canvas(page)).toHaveAttribute("data-interacting", "none");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
  await openLibrary(page);
  await expect(
    page.getByRole("button", { name: "Close library", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close library", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.locator(".library-panel").getByRole("button").last(),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Close library", exact: true }),
  ).toBeFocused();
  for (let index = 0; index < 6; index++) {
    await page.keyboard.press("Tab");
    expect(
      await page
        .locator(".library-panel")
        .evaluate((element) => element.contains(document.activeElement)),
    ).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Close library", exact: true }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Open library", exact: true }),
  ).toBeFocused();
  await activate(
    page,
    page.getByRole("button", { name: "Open inspector", exact: true }),
  );
  await expect(
    page.getByRole("button", { name: "Close library", exact: true }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Close inspector", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Close inspector", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Close inspector", exact: true }),
  ).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Open inspector", exact: true }),
  ).toBeFocused();
});
