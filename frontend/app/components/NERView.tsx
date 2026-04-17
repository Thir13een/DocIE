"use client";

import { motion } from "framer-motion";

interface Entity {
  text: string;
  label: string;
  start: number;
  end: number;
  color: string;
}

interface Props {
  text: string;
  entities: Entity[];
  onEntitiesChange?: (entities: Entity[]) => void;
}

const ENTITY_STYLES: Record<string, { color: string; bg: string; border: string }> = {
  PERSON:  { color: "#5b21b6", bg: "#f5f3ff", border: "#c4b5fd" },
  ORG:     { color: "#92400e", bg: "#fffbeb", border: "#fcd34d" },
  GPE:     { color: "#065f46", bg: "#f0fdf4", border: "#6ee7b7" },
  LOC:     { color: "#064e3b", bg: "#ecfdf5", border: "#a7f3d0" },
  DATE:    { color: "#991b1b", bg: "#fff1f2", border: "#fda4af" },
  EVENT:   { color: "#1e3a8a", bg: "#eff6ff", border: "#93c5fd" },
  PRODUCT: { color: "#9d174d", bg: "#fdf2f8", border: "#f9a8d4" },
  MISC:    { color: "#374151", bg: "#f8fafc", border: "#cbd5e1" },
};

function getStyle(label: string) {
  return ENTITY_STYLES[label] ?? { color: "#374151", bg: "#f8fafc", border: "#cbd5e1" };
}

export default function NERView({ text, entities }: Props) {
  const sorted = [...entities].sort((a, b) => a.start - b.start);

  if (!entities.length) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
          <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
          </svg>
        </div>
        <p className="text-sm text-slate-400">No named entities found in this document.</p>
      </div>
    );
  }

  const seen = new Map<string, { color: string; bg: string; border: string }>();
  entities.forEach((e) => seen.set(e.label, getStyle(e.label)));

  const labelCounts = new Map<string, number>();
  entities.forEach((e) => labelCounts.set(e.label, (labelCounts.get(e.label) ?? 0) + 1));

  // Build annotated text
  const segments: React.ReactNode[] = [];
  let cursor = 0;
  sorted.forEach((ent, i) => {
    const style = getStyle(ent.label);
    if (ent.start > cursor) {
      segments.push(<span key={`t-${i}`} className="text-slate-700">{text.slice(cursor, ent.start)}</span>);
    }
    segments.push(
      <span
        key={`e-${i}`}
        className="inline cursor-default"
        title={ent.label}
        style={{
          color: style.color,
          backgroundColor: style.bg,
          borderBottom: `2.5px solid ${style.border}`,
          padding: "1px 3px 0",
          borderRadius: "3px 3px 0 0",
          fontWeight: 500,
        }}
      >
        {ent.text}
        <sup
          style={{
            fontSize: "0.58em",
            fontWeight: 800,
            letterSpacing: "0.04em",
            color: style.color,
            marginLeft: "2px",
            opacity: 0.75,
          }}
        >
          {ent.label}
        </sup>
      </span>
    );
    cursor = ent.end;
  });
  if (cursor < text.length) {
    segments.push(<span key="t-tail" className="text-slate-700">{text.slice(cursor)}</span>);
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-semibold text-slate-500 bg-slate-100 rounded-full px-3 py-1">{entities.length} entities</span>
        <span className="text-xs font-semibold text-slate-500 bg-slate-100 rounded-full px-3 py-1">{seen.size} types</span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {[...seen.entries()].map(([label, style], i) => (
          <motion.span
            key={label}
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05, duration: 0.2 }}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest rounded-full px-3 py-1.5"
            style={{ background: style.bg, border: `1px solid ${style.border}`, color: style.color }}
          >
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: style.border }} />
            {label}
            <span className="ml-0.5 font-medium opacity-50">x{labelCounts.get(label)}</span>
          </motion.span>
        ))}
      </div>

      {/* Annotated text */}
      <div className="max-w-full break-words text-sm leading-8 sm:leading-9" style={{ textAlign: "justify", hyphens: "auto" }}>
        {segments}
      </div>
    </div>
  );
}
