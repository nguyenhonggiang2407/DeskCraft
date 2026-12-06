import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  ArrowRight,
  Download,
  FileJson,
  HelpCircle,
  History,
  LampDesk,
  Maximize2,
  PackageOpen,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import WorkspaceCanvas from "./components/WorkspaceCanvas";
import { LIBRARY, ROOM, TEMPLATES, blankLayout, cloneLayout } from "./data";
import {
  angle,
  clamp,
  MAX_ITEMS,
  makeItem,
  normalizeImported,
  resizeFromCenter,
  SIZE,
  snap,
  validateItem,
} from "./model";
import type { Point } from "./model";
import { commit, redo, undo } from "./history";
import type { HistoryState } from "./history";
import { readLayout, writeLayout } from "./storage";
import { downloadBlob, exportPng } from "./export";
import type { DeskItem, ItemKind, WorkspaceLayout } from "./types";

export type GestureMode = "move" | "resize" | "rotate";
function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onCommit: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(Math.round(value * 100) / 100)), [value]);
  return (
    <label className="field-label">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          if (!text.trim() || !Number.isFinite(Number(text))) {
            setText(String(value));
            return;
          }
          const next = clamp(Number(text), min, max);
          setText(String(next));
          onCommit(next);
        }}
      />
    </label>
  );
}
function NameField({
  item,
  onCommit,
}: {
  item: DeskItem;
  onCommit: (value: string) => void;
}) {
  const [text, setText] = useState(item.name);
  useEffect(() => setText(item.name), [item.id, item.name]);
  return (
    <label className="field-label">
      Object name
      <input
        maxLength={80}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={() => {
          const next = text.trim() || item.name;
          setText(next);
          onCommit(next);
        }}
      />
    </label>
  );
}

export default function App() {
  const [boot] = useState(readLayout);
  const [history, setHistory] = useState<HistoryState>(() => ({
    past: [],
    present: cloneLayout(boot.layout || TEMPLATES["calm-corner"]),
    future: [],
  }));
  const historyRef = useRef(history);
  const [draft, setDraft] = useState<WorkspaceLayout | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<GestureMode | "none">("none");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(boot.error || "");
  const [saveState, setSaveState] = useState(
    boot.error ? "Autosave paused" : "Saving…",
  );
  const [canSave, setCanSave] = useState(!boot.error);
  const [filter, setFilter] = useState<"all" | ItemKind>("all");
  const [drawer, setDrawer] = useState<"library" | "inspector" | null>(null);
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width:800px)").matches,
  );
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [exporting, setExporting] = useState(false);
  const importRef = useRef<HTMLInputElement>(null),
    svgRef = useRef<SVGSVGElement>(null);
  const libraryRef = useRef<HTMLElement>(null),
    inspectorRef = useRef<HTMLElement>(null);
  const libraryTrigger = useRef<HTMLButtonElement>(null),
    inspectorTrigger = useRef<HTMLButtonElement>(null);
  const gesture = useRef<{
    id: string;
    mode: GestureMode;
    start: Point;
    item: DeskItem;
    base: WorkspaceLayout;
    preview: WorkspaceLayout;
    moved: boolean;
  } | null>(null);
  const current = draft || history.present;
  const selected = current.items.find((item) => item.id === selectedId) || null;
  const validation = useMemo(
    () => (selected ? validateItem(selected, current.items) : null),
    [selected, current.items],
  );
  const invalidCount = useMemo(
    () =>
      current.items.filter((item) => {
        const v = validateItem(item, current.items);
        return v.outOfBounds || v.overlaps.length;
      }).length,
    [current.items],
  );

  const setState = (next: HistoryState) => {
    historyRef.current = next;
    setHistory(next);
  };
  const announce = (message: string) => {
    setNotice(message);
  };
  const apply = (next: WorkspaceLayout, message = "Object updated") => {
    setState(commit(historyRef.current, next));
    setCanSave(true);
    setError("");
    announce(message);
  };
  const updateItem = (id: string, patch: Partial<DeskItem>) =>
    apply({
      ...historyRef.current.present,
      items: historyRef.current.present.items.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    });
  const focusItem = (id: string) =>
    requestAnimationFrame(() =>
      document
        .querySelector<SVGGElement>(`[data-item-id="${CSS.escape(id)}"]`)
        ?.focus(),
    );
  const select = (id: string | null) => {
    setSelectedId(id);
  };
  const closeDrawer = () => {
    const previous = drawer;
    setDrawer(null);
    requestAnimationFrame(() =>
      (previous === "library"
        ? libraryTrigger
        : inspectorTrigger
      ).current?.focus(),
    );
  };

  useEffect(() => {
    const query = matchMedia("(max-width:800px)"),
      motion = matchMedia("(prefers-reduced-motion: reduce)");
    const resize = () => {
      setMobile(query.matches);
      if (!query.matches) setDrawer(null);
    };
    const changeMotion = () => setReduced(motion.matches);
    query.addEventListener("change", resize);
    motion.addEventListener("change", changeMotion);
    return () => {
      query.removeEventListener("change", resize);
      motion.removeEventListener("change", changeMotion);
    };
  }, []);
  useEffect(() => {
    if (!canSave || mode !== "none") return;
    setSaveState("Saving…");
    const timer = setTimeout(() => {
      const saved = writeLayout(history.present);
      setSaveState(saved ? "All changes saved" : "Storage unavailable");
      if (!saved)
        setError(
          "Autosave failed. Your current room is still open; export JSON to keep a backup.",
        );
    }, 250);
    return () => clearTimeout(timer);
  }, [history.present, canSave, mode]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!drawer || !mobile) return;
    const panel = (drawer === "library" ? libraryRef : inspectorRef).current;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusPanel = () => {
      if (!panel?.contains(document.activeElement))
        panel?.querySelector<HTMLButtonElement>(".close-drawer")?.focus();
    };
    const frame = requestAnimationFrame(focusPanel);
    // A drawer can still be visibility:hidden in the first frame, including
    // when switching from another modal. Retry once after its 180ms transition.
    const focusTimer = window.setTimeout(focusPanel, 200);
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      setDrawer(null);
      requestAnimationFrame(() =>
        (drawer === "library"
          ? libraryTrigger
          : inspectorTrigger
        ).current?.focus(),
      );
    };
    document.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(focusTimer);
      document.removeEventListener("keydown", escape);
      document.body.style.overflow = oldOverflow;
    };
  }, [drawer, mobile]);

  const addItem = (kind: ItemKind) => {
    if (current.items.length >= MAX_ITEMS) {
      setError(
        "This room already has 80 objects. Delete an object before adding another.",
      );
      return;
    }
    const item = makeItem(kind);
    apply(
      { ...current, items: [...current.items, item] },
      `${item.name} added`,
    );
    setSelectedId(item.id);
    setDrawer(null);
    focusItem(item.id);
  };
  const remove = (id: string) => {
    apply(
      { ...current, items: current.items.filter((item) => item.id !== id) },
      "Object deleted · undo is available",
    );
    setSelectedId(null);
  };
  const duplicate = (item: DeskItem) => {
    if (current.items.length >= MAX_ITEMS) {
      setError("This room already has 80 objects.");
      return;
    }
    const copy = {
      ...item,
      id: `${item.kind}-${crypto.randomUUID()}`,
      name: `${item.name.slice(0, 74)} copy`,
      x: snap(item.x + 40),
      y: snap(item.y + 40),
    };
    apply({ ...current, items: [...current.items, copy] }, "Object duplicated");
    select(copy.id);
  };
  const startGesture = (id: string, point: Point, type: GestureMode) => {
    const base = historyRef.current.present,
      item = base.items.find((entry) => entry.id === id);
    if (!item) return;
    gesture.current = {
      id,
      mode: type,
      start: point,
      item,
      base,
      preview: base,
      moved: false,
    };
    select(id);
    setMode(type);
  };
  const moveGesture = (point: Point) => {
    const g = gesture.current;
    if (!g) return;
    const delta = { x: point.x - g.start.x, y: point.y - g.start.y };
    if (Math.hypot(delta.x, delta.y) > 1) g.moved = true;
    let changed = g.item;
    if (g.mode === "move")
      changed = { ...g.item, x: g.item.x + delta.x, y: g.item.y + delta.y };
    if (g.mode === "resize") changed = resizeFromCenter(g.item, delta);
    if (g.mode === "rotate") {
      const cx = g.item.x + g.item.width / 2,
        cy = g.item.y + g.item.height / 2;
      const initial = Math.atan2(g.start.y - cy, g.start.x - cx),
        next = Math.atan2(point.y - cy, point.x - cx);
      changed = {
        ...g.item,
        rotation: angle(g.item.rotation + ((next - initial) * 180) / Math.PI),
      };
    }
    g.preview = {
      ...g.base,
      items: g.base.items.map((item) => (item.id === g.id ? changed : item)),
    };
    setDraft(g.preview);
  };
  const endGesture = () => {
    const g = gesture.current;
    if (!g) return;
    if (g.moved) {
      const final = {
        ...g.preview,
        items: g.preview.items.map((item) => {
          if (item.id !== g.id) return item;
          if (g.mode === "move")
            return { ...item, x: snap(item.x), y: snap(item.y) };
          if (g.mode === "rotate")
            return { ...item, rotation: angle(snap(item.rotation, 15)) };
          const width = clamp(snap(item.width), SIZE.min, SIZE.maxWidth),
            height = clamp(snap(item.height), SIZE.min, SIZE.maxHeight);
          return {
            ...item,
            width,
            height,
            x: item.x + (item.width - width) / 2,
            y: item.y + (item.height - height) / 2,
          };
        }),
      };
      apply(
        final,
        g.mode === "move"
          ? "Position snapped to grid"
          : g.mode === "resize"
            ? "Size snapped to grid"
            : "Rotation snapped to 15°",
      );
    }
    gesture.current = null;
    setDraft(null);
    setMode("none");
  };
  const cancelGesture = () => {
    if (!gesture.current) return;
    gesture.current = null;
    setDraft(null);
    setMode("none");
    announce("Edit cancelled");
  };
  const travel = (direction: "undo" | "redo") => {
    if (gesture.current) return;
    setState(
      direction === "undo"
        ? undo(historyRef.current)
        : redo(historyRef.current),
    );
    announce(direction === "undo" ? "Change undone" : "Change redone");
  };
  const keyItem = (event: KeyboardEvent<SVGGElement>, id: string) => {
    const item = current.items.find((entry) => entry.id === id);
    if (!item) return;
    if (
      event.target instanceof Element &&
      event.target.hasAttribute("data-handle")
    )
      return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(id);
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(id);
      return;
    }
    if (event.key.toLowerCase() === "r") {
      event.preventDefault();
      updateItem(id, { rotation: angle(item.rotation + 15) });
      return;
    }
    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      const step = event.shiftKey ? ROOM.grid : 5;
      updateItem(
        id,
        event.key === "ArrowLeft"
          ? { x: item.x - step }
          : event.key === "ArrowRight"
            ? { x: item.x + step }
            : event.key === "ArrowUp"
              ? { y: item.y - step }
              : { y: item.y + step },
      );
    }
  };
  const keyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      if (gesture.current) cancelGesture();
      else if (drawer) {
        event.preventDefault();
        closeDrawer();
      }
      return;
    }
    if (drawer && event.key === "Tab") {
      const panel = (drawer === "library" ? libraryRef : inspectorRef).current;
      const controls = panel?.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input:not(:disabled),[tabindex="0"]',
      );
      if (controls?.length) {
        const first = controls[0],
          last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }
    if ((event.target as HTMLElement).closest("input,textarea")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      travel(event.shiftKey ? "redo" : "undo");
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      travel("redo");
    }
  };
  const template = (key: string) => {
    apply(cloneLayout(TEMPLATES[key]), "Template loaded · undo is available");
    select(null);
    setDrawer(null);
  };
  const empty = () => {
    apply(blankLayout(), "Blank room ready");
    select(null);
    setDrawer(null);
  };
  const json = () => {
    downloadBlob(
      "deskcraft-layout.json",
      new Blob([JSON.stringify(historyRef.current.present, null, 2)], {
        type: "application/json",
      }),
    );
    announce("JSON exported");
  };
  const importJson = async (file: File) => {
    try {
      if (file.size > 256 * 1024)
        throw new Error("Choose a JSON file smaller than 256 KB.");
      const next = normalizeImported(JSON.parse(await file.text()));
      apply(next, "Layout imported");
      select(null);
      setDrawer(null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not import this file. Your current room is unchanged.",
      );
    }
  };
  const png = async () => {
    if (!svgRef.current) return;
    setExporting(true);
    try {
      downloadBlob("deskcraft-layout.png", await exportPng(svgRef.current));
      announce("PNG exported · 2000 × 1280 px");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "PNG export failed. Export JSON to keep your work.",
      );
    } finally {
      setExporting(false);
    }
  };
  const panelAttributes = (panel: "library" | "inspector") => ({
    inert: mobile && drawer !== panel,
    role: mobile && drawer === panel ? "dialog" : undefined,
    "aria-modal": mobile && drawer === panel ? (true as const) : undefined,
  });

  return (
    <div className="deskcraft-app" onKeyDown={keyboard}>
      <header className="topbar" inert={!!drawer}>
        <div className="brand">
          <div className="brand-mark">
            <LampDesk size={18} />
          </div>
          <div>
            <p className="kicker">2D WORKSPACE PLANNER</p>
            <h1>DeskCraft</h1>
          </div>
        </div>
        <div className="top-actions">
          <span
            className={`save-state ${saveState === "Storage unavailable" ? "save-error" : ""}`}
          >
            <span className="save-dot" />
            {saveState}
          </span>
          <button
            ref={libraryTrigger}
            className="icon-button mobile-only"
            aria-label="Open library"
            onClick={() => setDrawer("library")}
          >
            <PanelLeft size={18} />
          </button>
          <button
            ref={inspectorTrigger}
            className="icon-button mobile-only"
            aria-label="Open inspector"
            onClick={() => setDrawer("inspector")}
          >
            <PanelRight size={18} />
          </button>
          <button
            className="secondary-button"
            aria-label="Export JSON"
            onClick={json}
          >
            <FileJson size={16} />
            <span>JSON</span>
          </button>
          <button
            className="secondary-button"
            aria-label="Import JSON"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={16} />
            <span>Import</span>
          </button>
          <button
            className="primary-button"
            aria-label="Export PNG"
            onClick={png}
            disabled={exporting}
          >
            <Download size={16} />
            <span>{exporting ? "Exporting…" : "Export PNG"}</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Import layout file"
            onChange={(e) => {
              if (e.target.files?.[0]) void importJson(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </div>
      </header>
      {error && (
        <div className="app-error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="action-notice" role="status" aria-live="polite">
        {notice}
      </div>
      {drawer && (
        <button
          className="drawer-backdrop"
          aria-label="Close drawer"
          tabIndex={-1}
          onClick={closeDrawer}
        />
      )}
      <main className="workspace-shell">
        <aside
          ref={libraryRef}
          {...panelAttributes("library")}
          aria-label="Object library"
          className={`library-panel ${drawer === "library" ? "drawer-open" : ""}`}
        >
          <div className="panel-heading">
            <div>
              <p className="kicker">LIBRARY</p>
              <h2>Build your corner</h2>
            </div>
            <button
              className="close-drawer mobile-only"
              aria-label="Close library"
              onClick={closeDrawer}
            >
              <X size={18} />
            </button>
          </div>
          <p className="panel-intro">
            Add a piece, then make it yours. A small room for your next big
            idea.
          </p>
          <div className="filter-row" role="group" aria-label="Filter library">
            <button
              className={filter === "all" ? "filter active" : "filter"}
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            {LIBRARY.map((entry) => (
              <button
                key={entry.kind}
                className={filter === entry.kind ? "filter active" : "filter"}
                aria-pressed={filter === entry.kind}
                onClick={() => setFilter(entry.kind)}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <div className="library-grid">
            {LIBRARY.filter(
              (entry) => filter === "all" || entry.kind === filter,
            ).map((entry) => (
              <button
                key={entry.kind}
                className="library-card"
                data-testid={`add-${entry.kind}`}
                onClick={() => addItem(entry.kind)}
              >
                <span
                  className={`mini-object ${entry.kind}`}
                  style={{ background: entry.color }}
                />
                <span>
                  <strong>{entry.label}</strong>
                  <small>{entry.description}</small>
                </span>
                <Plus size={16} />
              </button>
            ))}
          </div>
          <div className="templates">
            <div className="section-label">
              <span>STARTING POINTS</span>
              <PackageOpen size={14} />
            </div>
            {Object.entries(TEMPLATES).map(([key, value]) => (
              <button
                key={key}
                className="template-card"
                onClick={() => template(key)}
              >
                <span className="template-preview" data-template={key}>
                  {value.items.map((item) => (
                    <i
                      key={item.id}
                      style={{
                        left: `${item.x / 10}%`,
                        top: `${item.y / 6.4}%`,
                        width: `${item.width / 10}%`,
                        height: `${item.height / 6.4}%`,
                        background: item.color,
                      }}
                    />
                  ))}
                </span>
                <span>
                  <strong>{value.name}</strong>
                  <small>{value.items.length} objects · open and edit</small>
                </span>
                <ArrowRight size={15} />
              </button>
            ))}
            <button className="blank-button" onClick={empty}>
              Start with a blank room <ArrowRight size={15} />
            </button>
          </div>
          <div className="help-tip">
            <HelpCircle size={16} />
            <span>
              <strong>A few small moves</strong>Select an object. Drag to place;
              use the handles to resize or rotate. Arrow keys nudge, R rotates,
              Delete removes.
            </span>
          </div>
        </aside>
        <section className="canvas-panel" inert={!!drawer}>
          <div className="canvas-toolbar">
            <div>
              <p className="kicker">{current.name}</p>
              <span className="canvas-meta">
                {current.items.length} objects · {ROOM.width} × {ROOM.height} px
              </span>
            </div>
            <div className="history-actions">
              <button
                className="icon-button"
                aria-label="Undo"
                onClick={() => travel("undo")}
                disabled={!history.past.length || mode !== "none"}
              >
                <Undo2 size={17} />
              </button>
              <button
                className="icon-button"
                aria-label="Redo"
                onClick={() => travel("redo")}
                disabled={!history.future.length || mode !== "none"}
              >
                <Redo2 size={17} />
              </button>
              <span className="history-count">
                <History size={14} /> {history.past.length}/50
              </span>
            </div>
          </div>
          <div className="room-stage">
            <WorkspaceCanvas
              svgRef={svgRef}
              layout={current}
              selectedId={selectedId}
              activeId={gesture.current?.id || null}
              mode={mode}
              reducedMotion={reduced}
              onSelect={select}
              onGestureStart={startGesture}
              onGestureMove={moveGesture}
              onGestureEnd={endGesture}
              onGestureCancel={cancelGesture}
              onKeyItem={keyItem}
              onHandleKey={(id, type, event) => {
                const item = current.items.find((entry) => entry.id === id);
                if (!item || !event.key.startsWith("Arrow")) return;
                event.preventDefault();
                event.stopPropagation();
                const step =
                  event.key === "ArrowLeft" || event.key === "ArrowDown"
                    ? -20
                    : 20;
                if (type === "rotate")
                  updateItem(id, {
                    rotation: angle(item.rotation + (step / 20) * 15),
                  });
                else
                  updateItem(id, {
                    width: clamp(item.width + step, SIZE.min, SIZE.maxWidth),
                    height: clamp(item.height + step, SIZE.min, SIZE.maxHeight),
                  });
              }}
            />
            {!current.items.length && (
              <div className="empty-room">
                <span>YOUR NEXT FOCUS SPACE</span>
                <h2>A fresh start.</h2>
                <p>Bring in a desk, a little green, and a place to think.</p>
                <button
                  className="primary-button"
                  onClick={() =>
                    mobile ? setDrawer("library") : addItem("desk")
                  }
                >
                  <Plus size={16} />
                  Add first object
                </button>
              </div>
            )}
          </div>
          <div className="canvas-hint" id="canvas-help">
            <span>
              <kbd>Drag</kbd> move
            </span>
            <span>
              <kbd>↘</kbd> resize
            </span>
            <span>
              <kbd>R</kbd> rotate
            </span>
            <span>
              <kbd>Ctrl/⌘ Z</kbd> undo
            </span>
          </div>
          {!!current.items.length && (
            <div className="object-list" aria-label="Room objects">
              {current.items.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={selectedId === item.id}
                  onClick={() => {
                    select(item.id);
                    focusItem(item.id);
                  }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
          {!!invalidCount && (
            <p className="room-warning">
              {invalidCount} object{invalidCount > 1 ? "s" : ""} need attention.
              Red outlines mark overlaps or room boundaries.
            </p>
          )}
        </section>
        <aside
          ref={inspectorRef}
          {...panelAttributes("inspector")}
          aria-label="Object inspector"
          className={`inspector-panel ${drawer === "inspector" ? "drawer-open" : ""}`}
        >
          <div className="panel-heading">
            <div>
              <p className="kicker">INSPECTOR</p>
              <h2>{selected ? selected.name : "Nothing selected"}</h2>
            </div>
            <button
              className="close-drawer mobile-only"
              aria-label="Close inspector"
              onClick={closeDrawer}
            >
              <X size={18} />
            </button>
          </div>
          {selected ? (
            <div className="inspector-content" key={selected.id}>
              <div
                className="selected-preview"
                style={{ background: selected.color }}
              >
                <span className={`preview-icon ${selected.kind}`} />
                <span>{selected.kind.toUpperCase()}</span>
              </div>
              <NameField
                item={selected}
                onCommit={(name) => updateItem(selected.id, { name })}
              />
              <div className="field-grid">
                <NumberField
                  label="Width"
                  value={selected.width}
                  min={SIZE.min}
                  max={SIZE.maxWidth}
                  onCommit={(width) => updateItem(selected.id, { width })}
                />
                <NumberField
                  label="Height"
                  value={selected.height}
                  min={SIZE.min}
                  max={SIZE.maxHeight}
                  onCommit={(height) => updateItem(selected.id, { height })}
                />
              </div>
              <div className="field-grid">
                <NumberField
                  label="X"
                  value={selected.x}
                  min={-2000}
                  max={3000}
                  onCommit={(x) => updateItem(selected.id, { x })}
                />
                <NumberField
                  label="Y"
                  value={selected.y}
                  min={-1280}
                  max={1920}
                  onCommit={(y) => updateItem(selected.id, { y })}
                />
              </div>
              <NumberField
                label="Rotation"
                value={selected.rotation}
                min={0}
                max={359}
                step={15}
                onCommit={(rotation) =>
                  updateItem(selected.id, { rotation: angle(rotation) })
                }
              />
              <div className="quick-actions">
                <button
                  className="secondary-button"
                  onClick={() =>
                    updateItem(selected.id, {
                      rotation: angle(selected.rotation - 15),
                    })
                  }
                >
                  <RotateCcw size={15} />
                  -15°
                </button>
                <button
                  className="secondary-button"
                  onClick={() =>
                    updateItem(selected.id, {
                      rotation: angle(selected.rotation + 15),
                    })
                  }
                >
                  +15°
                  <RotateCcw size={15} />
                </button>
              </div>
              {validation &&
              (validation.outOfBounds || validation.overlaps.length) ? (
                <div className="warning-box" role="alert">
                  <strong>Needs attention</strong>
                  <span>
                    {validation.outOfBounds
                      ? "This object crosses the room boundary. "
                      : ""}
                    {validation.overlaps.length
                      ? `It overlaps ${validation.overlaps.length} other object${validation.overlaps.length > 1 ? "s" : ""}. `
                      : ""}
                    Drag it apart or adjust X and Y.
                  </span>
                </div>
              ) : (
                <div className="safe-box">
                  <span className="safe-check">✓</span>
                  <span>
                    <strong>Clear placement</strong>
                    <small>No overlaps or boundary crossings.</small>
                  </span>
                </div>
              )}
              <div className="inspector-footer">
                <button
                  className="danger-button"
                  onClick={() => remove(selected.id)}
                >
                  <Trash2 size={15} />
                  Delete object
                </button>
                <button
                  className="secondary-button"
                  onClick={() => duplicate(selected)}
                >
                  Duplicate
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-inspector">
              <Maximize2 size={26} />
              <p>Select an object to edit its size, rotation and name.</p>
              <small>
                Choose an object on the canvas or in the list below it.
              </small>
            </div>
          )}
        </aside>
      </main>
      <footer className="statusbar" inert={!!drawer}>
        <span>
          <Save size={14} />
          {saveState}
        </span>
        <span>Local-only workspace · export JSON to take it with you</span>
        <span>Made for a calmer corner</span>
      </footer>
    </div>
  );
}
