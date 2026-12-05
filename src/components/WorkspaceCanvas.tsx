import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent, KeyboardEvent } from "react";
import { ROOM } from "../data";
import { snap, validateItem } from "../model";
import type { DeskItem, WorkspaceLayout } from "../types";

type Props = {
  layout: WorkspaceLayout;
  selectedId: string | null;
  draggingId: string | null;
  onSelect: (id: string) => void;
  onDragStart: (id: string, point: { x: number; y: number }) => void;
  onDragMove: (point: { x: number; y: number }) => void;
  onDragEnd: () => void;
  onKeyItem: (event: KeyboardEvent<SVGGElement>, id: string) => void;
};

const label = (kind: DeskItem["kind"]) => ({ desk: "desk", chair: "chair", shelf: "shelf", plant: "plant", lamp: "lamp" })[kind];

function ItemArt({ item }: { item: DeskItem }) {
  const fill = item.color;
  if (item.kind === "desk") return <><rect x="2" y="12" width={item.width - 4} height={item.height * .36} rx="12" fill={fill} /><path d={`M22 ${item.height * .48}v${item.height * .45}M${item.width - 22} ${item.height * .48}v${item.height * .45}`} stroke="#594b3d" strokeWidth="9" strokeLinecap="round" /><path d={`M34 ${item.height * .59}h${item.width - 68}`} stroke="#f6e6cb" strokeWidth="6" strokeLinecap="round" opacity=".55" /></>;
  if (item.kind === "chair") return <><rect x="24" y="18" width={item.width - 48} height={item.height * .43} rx="24" fill={fill} /><rect x="31" y={item.height * .5} width={item.width - 62} height={item.height * .28} rx="16" fill="#4d6d76" /><path d={`M${item.width / 2} ${item.height * .77}v${item.height * .16}M${item.width * .28} ${item.height * .93}h${item.width * .44}`} stroke="#273c43" strokeWidth="8" strokeLinecap="round" /></>;
  if (item.kind === "shelf") return <><rect x="8" y="4" width={item.width - 16} height={item.height - 8} rx="8" fill={fill} /><path d={`M12 ${item.height * .28}h${item.width - 24}M12 ${item.height * .55}h${item.width - 24}M12 ${item.height * .8}h${item.width - 24}`} stroke="#e9d7bc" strokeWidth="7" /><path d={`M${item.width * .28} 12v${item.height - 24}M${item.width * .7} 12v${item.height - 24}`} stroke="#684f3d" strokeWidth="4" opacity=".65" /></>;
  if (item.kind === "plant") return <><path d={`M${item.width * .3} ${item.height * .54}q${item.width * .2} -${item.height * .45} ${item.width * .4} 0`} stroke="#47734a" strokeWidth="7" fill="none" /><circle cx={item.width * .32} cy={item.height * .35} r={item.width * .18} fill="#709b70" /><circle cx={item.width * .64} cy={item.height * .27} r={item.width * .21} fill="#88ad77" /><circle cx={item.width * .7} cy={item.height * .48} r={item.width * .14} fill="#56865b" /><path d={`M${item.width * .27} ${item.height * .55}h${item.width * .46}l-${item.width * .08} ${item.height * .3}h-${item.width * .3}z`} fill="#c47e58" /></>;
  return <><path d={`M${item.width * .48} ${item.height * .75}v-${item.height * .38}l-${item.width * .18}-${item.height * .12}h${item.width * .4}`} stroke="#756640" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d={`M${item.width * .22} ${item.height * .22}q${item.width * .28} -${item.height * .18} ${item.width * .56} 0l-${item.width * .1} ${item.height * .18}h-${item.width * .36}z`} fill={fill} /><ellipse cx={item.width * .48} cy={item.height * .84} rx={item.width * .27} ry="9" fill="#756640" /></>;
}

export default function WorkspaceCanvas({ layout, selectedId, draggingId, onSelect, onDragStart, onDragMove, onDragEnd, onKeyItem }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const point = (event: ReactPointerEvent<SVGSVGElement | SVGGElement>) => {
    const svg = svgRef.current!; const rect = svg.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * ROOM.width / rect.width, y: (event.clientY - rect.top) * ROOM.height / rect.height };
  };
  const down = (event: ReactPointerEvent<SVGGElement>, id: string) => {
    event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); onSelect(id); onDragStart(id, point(event));
  };
  return <div className="canvas-frame"><svg ref={svgRef} className="room-svg" viewBox={`0 0 ${ROOM.width} ${ROOM.height}`} role="application" aria-label="DeskCraft room canvas" onPointerMove={(event) => draggingId && onDragMove(point(event))} onPointerUp={onDragEnd} onPointerCancel={onDragEnd} onClick={() => onSelect("")}>
    <defs><pattern id="deskcraft-grid" width={ROOM.grid} height={ROOM.grid} patternUnits="userSpaceOnUse"><path d={`M ${ROOM.grid} 0 L 0 0 0 ${ROOM.grid}`} fill="none" stroke="#dcd9d0" strokeWidth="1" /></pattern><filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#4e4035" floodOpacity=".13" /></filter></defs>
    <rect width={ROOM.width} height={ROOM.height} rx="18" fill="#fbfaf6" /><rect width={ROOM.width} height={ROOM.height} rx="18" fill="url(#deskcraft-grid)" /><path d={`M0 70H${ROOM.width}M70 0V${ROOM.height}`} stroke="#e9e4da" strokeWidth="2" strokeDasharray="5 10" />
    {layout.items.map((item) => { const selected = item.id === selectedId; const validation = validateItem(item, layout.items); const warning = validation.outOfBounds || validation.overlaps.length > 0; return <g key={item.id} data-item-id={item.id} className={`canvas-item ${selected ? "is-selected" : ""} ${warning ? "has-warning" : ""} ${draggingId === item.id ? "is-dragging" : ""}`} transform={`translate(${item.x + item.width / 2} ${item.y + item.height / 2}) rotate(${item.rotation}) translate(${-item.width / 2} ${-item.height / 2})`} tabIndex={0} role="button" aria-label={`${item.name}, ${label(item.kind)}`} onPointerDown={(event) => down(event, item.id)} onKeyDown={(event) => onKeyItem(event, item.id)} onClick={(event) => { event.stopPropagation(); onSelect(item.id); }}><rect className="item-hit" x="-8" y="-8" width={item.width + 16} height={item.height + 16} rx="16" fill={selected ? "#fff8" : "transparent"} filter={selected ? "url(#soft-shadow)" : undefined} /><ItemArt item={item} />{selected && <><rect className="selection-outline" x="-7" y="-7" width={item.width + 14} height={item.height + 14} rx="14" /><circle className="handle handle-ne" cx={item.width} cy="0" r="9" /><circle className="handle handle-sw" cx="0" cy={item.height} r="9" /></>}{warning && <path className="warning-outline" d={`M0 0h${item.width}v${item.height}H0z`} />}</g>; })}
    {draggingId && <><line className="guide-line" x1="0" x2={ROOM.width} y1={snap(layout.items.find((item) => item.id === draggingId)?.y ?? 0)} y2={snap(layout.items.find((item) => item.id === draggingId)?.y ?? 0)} /><line className="guide-line" y1="0" y2={ROOM.height} x1={snap(layout.items.find((item) => item.id === draggingId)?.x ?? 0)} x2={snap(layout.items.find((item) => item.id === draggingId)?.x ?? 0)} /></>}
  </svg></div>;
}
