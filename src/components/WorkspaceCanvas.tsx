import { useEffect, useRef, useState } from "react";
import type {
  PointerEvent as ReactPointerEvent,
  KeyboardEvent,
  RefObject,
} from "react";
import { ROOM } from "../data";
import { snap, validateItem } from "../model";
import type { Point } from "../model";
import type { DeskItem, WorkspaceLayout } from "../types";
import type { GestureMode } from "../App";
type Props = {
  svgRef: RefObject<SVGSVGElement | null>;
  layout: WorkspaceLayout;
  selectedId: string | null;
  activeId: string | null;
  mode: GestureMode | "none";
  reducedMotion: boolean;
  onSelect: (id: string | null) => void;
  onGestureStart: (id: string, point: Point, mode: GestureMode) => void;
  onGestureMove: (point: Point) => void;
  onGestureEnd: () => void;
  onGestureCancel: () => void;
  onKeyItem: (event: KeyboardEvent<SVGGElement>, id: string) => void;
  onHandleKey: (
    id: string,
    type: "resize" | "rotate",
    event: KeyboardEvent<SVGGElement>,
  ) => void;
};
function ItemArt({ item }: { item: DeskItem }) {
  const fill = item.color;
  if (item.kind === "desk")
    return (
      <>
        <rect
          x="2"
          y="12"
          width={item.width - 4}
          height={item.height * 0.36}
          rx="12"
          fill={fill}
        />
        <path
          d={`M22 ${item.height * 0.48}v${item.height * 0.45}M${item.width - 22} ${item.height * 0.48}v${item.height * 0.45}`}
          stroke="#594b3d"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path
          d={`M34 ${item.height * 0.59}h${item.width - 68}`}
          stroke="#f6e6cb"
          strokeWidth="6"
          strokeLinecap="round"
          opacity=".55"
        />
      </>
    );
  if (item.kind === "chair")
    return (
      <>
        <rect
          x="24"
          y="18"
          width={item.width - 48}
          height={item.height * 0.43}
          rx="24"
          fill={fill}
        />
        <rect
          x="31"
          y={item.height * 0.5}
          width={item.width - 62}
          height={item.height * 0.28}
          rx="16"
          fill="#4d6d76"
        />
        <path
          d={`M${item.width / 2} ${item.height * 0.77}v${item.height * 0.16}M${item.width * 0.28} ${item.height * 0.93}h${item.width * 0.44}`}
          stroke="#273c43"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </>
    );
  if (item.kind === "shelf")
    return (
      <>
        <rect
          x="8"
          y="4"
          width={item.width - 16}
          height={item.height - 8}
          rx="8"
          fill={fill}
        />
        <path
          d={`M12 ${item.height * 0.28}h${item.width - 24}M12 ${item.height * 0.55}h${item.width - 24}M12 ${item.height * 0.8}h${item.width - 24}`}
          stroke="#e9d7bc"
          strokeWidth="7"
        />
        <path
          d={`M${item.width * 0.28} 12v${item.height - 24}M${item.width * 0.7} 12v${item.height - 24}`}
          stroke="#684f3d"
          strokeWidth="4"
          opacity=".65"
        />
      </>
    );
  if (item.kind === "plant")
    return (
      <>
        <path
          d={`M${item.width * 0.3} ${item.height * 0.54}q${item.width * 0.2} -${item.height * 0.45} ${item.width * 0.4} 0`}
          stroke="#47734a"
          strokeWidth="7"
          fill="none"
        />
        <circle
          cx={item.width * 0.32}
          cy={item.height * 0.35}
          r={item.width * 0.18}
          fill="#709b70"
        />
        <circle
          cx={item.width * 0.64}
          cy={item.height * 0.27}
          r={item.width * 0.21}
          fill="#88ad77"
        />
        <circle
          cx={item.width * 0.7}
          cy={item.height * 0.48}
          r={item.width * 0.14}
          fill="#56865b"
        />
        <path
          d={`M${item.width * 0.27} ${item.height * 0.55}h${item.width * 0.46}l-${item.width * 0.08} ${item.height * 0.3}h-${item.width * 0.3}z`}
          fill="#c47e58"
        />
      </>
    );
  return (
    <>
      <path
        d={`M${item.width * 0.48} ${item.height * 0.75}v-${item.height * 0.38}l-${item.width * 0.18}-${item.height * 0.12}h${item.width * 0.4}`}
        stroke="#756640"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={`M${item.width * 0.22} ${item.height * 0.22}q${item.width * 0.28} -${item.height * 0.18} ${item.width * 0.56} 0l-${item.width * 0.1} ${item.height * 0.18}h-${item.width * 0.36}z`}
        fill={fill}
      />
      <ellipse
        cx={item.width * 0.48}
        cy={item.height * 0.84}
        rx={item.width * 0.27}
        ry="9"
        fill="#756640"
      />
    </>
  );
}

export default function WorkspaceCanvas({
  svgRef,
  layout,
  selectedId,
  activeId,
  mode,
  reducedMotion,
  onSelect,
  onGestureStart,
  onGestureMove,
  onGestureEnd,
  onGestureCancel,
  onKeyItem,
  onHandleKey,
}: Props) {
  const pointer = useRef<number | null>(null);
  const itemPointerClick = useRef(false);
  const [uiScale, setUiScale] = useState(1);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(() =>
      setUiScale(Math.max(1, ROOM.width / svg.getBoundingClientRect().width)),
    );
    observer.observe(svg);
    return () => observer.disconnect();
  }, [svgRef]);
  const point = (event: ReactPointerEvent) => {
    const svg = svgRef.current!,
      matrix = svg.getScreenCTM();
    if (!matrix) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = event.clientX;
    pt.y = event.clientY;
    const local = pt.matrixTransform(matrix.inverse());
    return { x: local.x, y: local.y };
  };
  const down = (
    event: ReactPointerEvent<SVGGElement>,
    id: string,
    type: GestureMode,
  ) => {
    if (event.button !== 0 || pointer.current !== null) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus();
    pointer.current = event.pointerId;
    itemPointerClick.current = true;
    svgRef.current?.setPointerCapture(event.pointerId);
    onGestureStart(id, point(event), type);
  };
  const finish = (event: ReactPointerEvent, cancel = false) => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    if (cancel) onGestureCancel();
    else onGestureEnd();
    if (svgRef.current?.hasPointerCapture(event.pointerId))
      svgRef.current.releasePointerCapture(event.pointerId);
  };
  const active = layout.items.find((item) => item.id === activeId);
  return (
    <div className="canvas-frame">
      <svg
        ref={svgRef}
        className="room-svg"
        viewBox={`0 0 ${ROOM.width} ${ROOM.height}`}
        role="application"
        aria-label="DeskCraft room canvas"
        aria-describedby="canvas-help"
        data-interacting={mode}
        data-reduced-motion={reducedMotion}
        onPointerMove={(event) => {
          if (pointer.current === event.pointerId) onGestureMove(point(event));
        }}
        onPointerUp={(event) => finish(event)}
        onPointerCancel={(event) => finish(event, true)}
        onPointerDown={() => {
          itemPointerClick.current = false;
        }}
        onClick={() => {
          // Pointer capture retargets a completed object click to the SVG.
          if (itemPointerClick.current) {
            itemPointerClick.current = false;
            return;
          }
          onSelect(null);
        }}
      >
        <defs>
          <pattern
            id="deskcraft-grid"
            width={ROOM.grid}
            height={ROOM.grid}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${ROOM.grid} 0 L 0 0 0 ${ROOM.grid}`}
              fill="none"
              stroke="#dcd9d0"
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width={ROOM.width} height={ROOM.height} rx="18" fill="#fbfaf6" />
        <rect
          width={ROOM.width}
          height={ROOM.height}
          rx="18"
          fill="url(#deskcraft-grid)"
        />
        <path
          d={`M0 70H${ROOM.width}M70 0V${ROOM.height}`}
          stroke="#e9e4da"
          strokeWidth="2"
          strokeDasharray="5 10"
        />
        {layout.items.map((item) => {
          const selected = item.id === selectedId,
            validation = validateItem(item, layout.items),
            warning = validation.outOfBounds || validation.overlaps.length > 0;
          return (
            <g
              key={item.id}
              data-item-id={item.id}
              data-x={item.x}
              data-y={item.y}
              data-width={item.width}
              data-height={item.height}
              data-rotation={item.rotation}
              className={`canvas-item ${selected ? "is-selected" : ""} ${warning ? "has-warning" : ""} ${activeId === item.id && mode !== "none" ? "is-dragging" : ""}`}
              transform={`translate(${item.x} ${item.y})`}
              tabIndex={0}
              role="button"
              aria-label={`${item.name}, ${item.kind}`}
              aria-pressed={selected}
              onFocus={() => onSelect(item.id)}
              onPointerDown={(event) => down(event, item.id, "move")}
              onKeyDown={(event) => onKeyItem(event, item.id)}
              onClick={(event) => {
                event.stopPropagation();
                onSelect(item.id);
              }}
            >
              <g
                className="item-rotation"
                transform={`translate(${item.width / 2} ${item.height / 2}) rotate(${item.rotation}) translate(${-item.width / 2} ${-item.height / 2})`}
              >
                <rect
                  data-editor-ui="true"
                  className="item-hit"
                  x="-8"
                  y="-8"
                  width={item.width + 16}
                  height={item.height + 16}
                  rx="14"
                  fill={selected ? "#ffffff77" : "transparent"}
                />
                <ItemArt item={item} />
                {warning && (
                  <rect
                    data-editor-ui="true"
                    className="warning-outline"
                    width={item.width}
                    height={item.height}
                    rx="10"
                    fill="none"
                    stroke="#b7543e"
                    strokeWidth="3"
                    strokeDasharray="8 5"
                    pointerEvents="none"
                  />
                )}
                {selected && (
                  <g data-editor-ui="true">
                    <rect
                      className="selection-outline"
                      x="-7"
                      y="-7"
                      width={item.width + 14}
                      height={item.height + 14}
                      rx="14"
                      fill="none"
                      stroke="#3e704c"
                      strokeWidth="2"
                      pointerEvents="none"
                    />
                    <line
                      x1={item.width / 2}
                      x2={item.width / 2}
                      y1="-7"
                      y2={-36 * uiScale}
                      stroke="#3e704c"
                      strokeWidth="2"
                      pointerEvents="none"
                    />
                    {(["resize", "rotate"] as const).map((type) => {
                      const cx =
                          type === "resize" ? item.width : item.width / 2,
                        cy = type === "resize" ? item.height : -36 * uiScale;
                      return (
                        <g
                          key={type}
                          data-handle={type}
                          className={`handle handle-${type}`}
                          role="button"
                          tabIndex={0}
                          aria-label={`${type === "resize" ? "Resize" : "Rotate"} ${item.name}`}
                          onPointerDown={(event) => down(event, item.id, type)}
                          onKeyDown={(event) =>
                            onHandleKey(item.id, type, event)
                          }
                          onClick={(event) => event.stopPropagation()}
                        >
                          <circle
                            cx={cx}
                            cy={cy}
                            r={20 * uiScale}
                            fill="transparent"
                            pointerEvents="all"
                          />
                          <circle
                            cx={cx}
                            cy={cy}
                            r={7 * uiScale}
                            fill="#fff"
                            stroke="#3e704c"
                            strokeWidth={2 * uiScale}
                            pointerEvents="none"
                          />
                          {type === "resize" && (
                            <path
                              d={`M${cx - 3 * uiScale} ${cy + 2 * uiScale}L${cx + 2 * uiScale} ${cy - 3 * uiScale}`}
                              stroke="#3e704c"
                              strokeWidth={1.5 * uiScale}
                              pointerEvents="none"
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}
              </g>
            </g>
          );
        })}
        {active && mode === "move" && (
          <g data-editor-ui="true" pointerEvents="none">
            <line
              className="guide-line"
              x1="0"
              x2={ROOM.width}
              y1={snap(active.y)}
              y2={snap(active.y)}
            />
            <line
              className="guide-line"
              y1="0"
              y2={ROOM.height}
              x1={snap(active.x)}
              x2={snap(active.x)}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
