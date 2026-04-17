"use client";

import { motion } from "framer-motion";
import { useRef, useState } from "react";

interface Relation { subject: string; relation: string; object: string; evidence?: string | null }
interface Props { relations: Relation[]; error?: string | null }

export default function REView({ relations, error }: Props) {
  const [search, setSearch] = useState("");
  const [graphOpen, setGraphOpen] = useState(true);

  const filtered = relations.filter((r) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.subject.toLowerCase().includes(q) || r.object.toLowerCase().includes(q) || r.relation.toLowerCase().includes(q);
  });

  if (!relations.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
          <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
          </svg>
        </div>
        <p className="text-sm text-slate-500">{error ? "Relation extraction could not run." : "No relations extracted."}</p>
        {error && <p className="mt-2 max-w-md text-xs text-red-500">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-xl px-4 py-3 text-sm text-amber-800" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>{error}</div>}

      <div className="flex flex-wrap items-center gap-3">
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-500">{relations.length} relations</span>
        <div className="relative min-w-[200px] max-w-xs flex-1">
          <svg className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by subject, relation or object..."
            className="w-full rounded-xl py-2 pl-9 pr-3 text-sm outline-none transition-all"
            style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#1e293b" }}
            onFocus={(e) => (e.currentTarget.style.borderColor = "#6366f1")}
            onBlur={(e) => (e.currentTarget.style.borderColor = "#e2e8f0")}
          />
        </div>
        {search && filtered.length !== relations.length && (
          <span className="text-xs text-slate-400">{filtered.length} shown</span>
        )}
      </div>

      <div>
        <button
          onClick={() => setGraphOpen((o) => !o)}
          className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-700"
        >
          <motion.span animate={{ rotate: graphOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </motion.span>
          Relation graph
          <span className="text-xs font-normal text-slate-400">{relations.length} nodes</span>
        </button>

        <motion.div
          initial={false}
          animate={{ height: graphOpen ? "auto" : 0, opacity: graphOpen ? 1 : 0 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          style={{ overflow: "hidden" }}
        >
          <RelationGraph relations={relations} />
        </motion.div>
      </div>

      <div className="space-y-2">
        {filtered.map((r, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03, duration: 0.2 }}
            className="cursor-default rounded-xl px-4 py-3"
            style={{ background: "#ffffff", border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}
            onMouseEnter={(e) => { const d = e.currentTarget as HTMLDivElement; d.style.boxShadow = "0 4px 16px rgba(79,70,229,0.10)"; d.style.borderColor = "rgba(79,70,229,0.22)"; }}
            onMouseLeave={(e) => { const d = e.currentTarget as HTMLDivElement; d.style.boxShadow = "0 1px 3px rgba(0,0,0,0.04)"; d.style.borderColor = "rgba(0,0,0,0.07)"; }}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <span className="max-w-full truncate rounded-lg px-3 py-1.5 text-sm font-semibold sm:max-w-[220px]"
                style={{ background: "#ede9fe", color: "#4c1d95", border: "1px solid #c4b5fd" }} title={r.subject}>{r.subject}</span>
              <div className="flex flex-shrink-0 items-center gap-1.5">
                <div className="h-px w-4" style={{ background: "rgba(0,0,0,0.1)" }} />
                <span className="whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-xs font-semibold"
                  style={{ background: "#f8fafc", border: "1px solid #e2e8f0", color: "#64748b" }}>{r.relation}</span>
                <div className="h-px w-4" style={{ background: "rgba(0,0,0,0.1)" }} />
                <svg className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5-5 5M6 7l5 5-5 5" />
                </svg>
              </div>
              <span className="max-w-full truncate rounded-lg px-3 py-1.5 text-sm font-semibold sm:max-w-[220px]"
                style={{ background: "#d1fae5", color: "#064e3b", border: "1px solid #6ee7b7" }} title={r.object}>{r.object}</span>
            </div>
            {r.evidence && (
              <p className="mt-2.5 pl-3 text-sm leading-relaxed text-slate-500" style={{ borderLeft: "2px solid #c4b5fd" }}>{r.evidence}</p>
            )}
          </motion.div>
        ))}
        {filtered.length === 0 && search && (
          <p className="py-8 text-center text-sm text-slate-400">No relations match &quot;{search}&quot;</p>
        )}
      </div>
    </div>
  );
}

function RelationGraph({ relations }: { relations: Relation[] }) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const nodes = [...new Set(relations.flatMap((r) => [r.subject, r.object]))].slice(0, 16);
  if (nodes.length < 2) return null;

  const W = 1180, H = 900;
  const cx = W / 2, cy = H / 2;
  const radius = Math.min(W, H) * 0.41;
  const nodeR = 52;

  const positions = new Map(nodes.map((node, i) => {
    const angle = (Math.PI * 2 * i) / nodes.length - Math.PI / 2;
    return [node, { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) }];
  }));

  const subjects = new Set(relations.map((r) => r.subject));
  const objects = new Set(relations.map((r) => r.object));

  const nodeColor = (node: string) => {
    const isSub = subjects.has(node), isObj = objects.has(node);
    if (isSub && isObj) return { stroke: "#0284c7", fill: "#eff6ff", text: "#1e3a8a" };
    if (isSub) return { stroke: "#4f46e5", fill: "#ede9fe", text: "#3730a3" };
    return { stroke: "#059669", fill: "#f0fdf4", text: "#064e3b" };
  };

  const truncate = (s: string) => s.length > 16 ? s.slice(0, 15) + "..." : s;
  const viewW = W / zoom;
  const viewH = H / zoom;
  const viewX = (W - viewW) / 2 + pan.x;
  const viewY = (H - viewH) / 2 + pan.y;
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  const clampZoom = (value: number) => Math.min(2.6, Math.max(0.75, value));
  const onWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const direction = event.deltaY > 0 ? -0.12 : 0.12;
    setZoom((z) => Number(clampZoom(z + direction).toFixed(2)));
  };
  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
  };
  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scaleX = viewW / rect.width;
    const scaleY = viewH / rect.height;
    const dx = (event.clientX - dragRef.current.x) * scaleX;
    const dy = (event.clientY - dragRef.current.y) * scaleY;
    setPan({ x: dragRef.current.panX - dx, y: dragRef.current.panY - dy });
  };
  const onPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
  };

  return (
    <div className="mb-1 rounded-2xl p-3 sm:p-5" style={{ background: "#ffffff", border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Graph view</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 sm:gap-4">
          {[{ color: "#4f46e5", bg: "#ede9fe", label: "Subject" }, { color: "#059669", bg: "#f0fdf4", label: "Object" }, { color: "#0284c7", bg: "#eff6ff", label: "Both" }].map(({ color, bg, label }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border-2" style={{ background: bg, borderColor: color }} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-400">Scroll to zoom, drag to move</span>
        <button
          type="button"
          onClick={resetView}
          className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
          style={{ borderColor: "#e2e8f0", background: "rgba(255,255,255,0.72)" }}
        >
          Reset view
        </button>
        <span className="text-xs font-semibold text-slate-400">{Math.round(zoom * 100)}%</span>
      </div>
      <svg
        viewBox={`${viewX} ${viewY} ${viewW} ${viewH}`}
        className="w-full cursor-grab active:cursor-grabbing"
        style={{ height: "clamp(620px, 76vw, 920px)", touchAction: "none" }}
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <defs>
          <marker id="arr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="rgba(79,70,229,0.4)" />
          </marker>
        </defs>
        {relations.slice(0, 24).map((r, i) => {
          const from = positions.get(r.subject), to = positions.get(r.object);
          if (!from || !to) return null;
          const dx = to.x - from.x, dy = to.y - from.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          const ux = dx / len, uy = dy / len;
          const sx = from.x + ux * nodeR, sy = from.y + uy * nodeR;
          const ex = to.x - ux * (nodeR + 14), ey = to.y - uy * (nodeR + 14);
          const midX = (from.x + to.x) / 2, midY = (from.y + to.y) / 2;
          const cdx = midX - cx, cdy = midY - cy;
          const cdLen = Math.sqrt(cdx * cdx + cdy * cdy) || 1;
          const curveOffset = 78 + (i % 4) * 24;
          const cpX = midX + (cdx / cdLen) * curveOffset, cpY = midY + (cdy / cdLen) * curveOffset;
          const lx = 0.25 * sx + 0.5 * cpX + 0.25 * ex;
          const ly = 0.25 * sy + 0.5 * cpY + 0.25 * ey;
          return (
            <g key={`e-${i}`}>
              <path d={`M ${sx} ${sy} Q ${cpX} ${cpY} ${ex} ${ey}`} fill="none" stroke="rgba(79,70,229,0.24)" strokeWidth="2.3" markerEnd="url(#arr)" />
              <rect x={lx - 58} y={ly - 25} width="116" height="22" rx="7" fill="rgba(255,255,255,0.82)" />
              <text x={lx} y={ly - 10} fill="#475569" fontSize="13" textAnchor="middle" fontFamily="monospace">{r.relation.length > 16 ? r.relation.slice(0, 14) + "..." : r.relation}</text>
            </g>
          );
        })}
        {nodes.map((node) => {
          const pos = positions.get(node);
          if (!pos) return null;
          const c = nodeColor(node);
          const words = node.split(/\s+/);
          const line1 = words.slice(0, Math.ceil(words.length / 2)).join(" ");
          const line2 = words.slice(Math.ceil(words.length / 2)).join(" ");
          return (
            <g key={node}>
              <circle cx={pos.x} cy={pos.y} r={nodeR + 8} fill={c.fill} stroke={c.stroke} strokeWidth="0.5" opacity="0.35" />
              <circle cx={pos.x} cy={pos.y} r={nodeR} fill={c.fill} stroke={c.stroke} strokeWidth="2.5"
                style={{ filter: `drop-shadow(0 3px 7px ${c.stroke}25)` }} />
              {line2 ? (
                <>
                  <text x={pos.x} y={pos.y - 5} fill={c.text} fontSize="13.5" textAnchor="middle" fontWeight="800">{truncate(line1)}</text>
                  <text x={pos.x} y={pos.y + 14} fill={c.text} fontSize="13.5" textAnchor="middle" fontWeight="800">{truncate(line2)}</text>
                </>
              ) : (
                <text x={pos.x} y={pos.y + 5} fill={c.text} fontSize="13.5" textAnchor="middle" fontWeight="800">{truncate(line1)}</text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
