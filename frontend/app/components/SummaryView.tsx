"use client";

import { motion } from "framer-motion";

interface ScoredSentence {
  sentence: string;
  score: number;
  original_index: number;
  top_trigrams?: string[];
}

interface Props {
  text?: string;
  summary: string;
  abstractiveSummary?: string | null;
  summaryError?: string | null;
  summaryMode?: string;
  sentences?: ScoredSentence[];
  topTrigrams?: { trigram: string; count: number }[];
  topTrigramsOrder?: "asc" | "desc";
}

const RANK_COLORS = [
  { bg: "#fef3c7", border: "#f59e0b", text: "#92400e", badge: "#d97706" },
  { bg: "#dcfce7", border: "#6ee7b7", text: "#065f46", badge: "#059669" },
  { bg: "#dbeafe", border: "#93c5fd", text: "#1e3a8a", badge: "#2563eb" },
  { bg: "#fae8ff", border: "#e879f9", text: "#6b21a8", badge: "#9333ea" },
];

function rankColor(rank: number) {
  if (rank <= 1) return RANK_COLORS[0];
  if (rank <= 3) return RANK_COLORS[1];
  if (rank <= 6) return RANK_COLORS[2];
  return RANK_COLORS[3];
}

function trigramColor(count: number, maxCount: number) {
  const r = count / Math.max(maxCount, 1);
  if (r > 0.6) return { bg: "#fef3c7", border: "#fbbf24", text: "#92400e" };
  if (r > 0.3) return { bg: "#dcfce7", border: "#6ee7b7", text: "#065f46" };
  return              { bg: "#ede9fe", border: "#c4b5fd", text: "#5b21b6" };
}

function cleanDisplayText(text: string) {
  return text
    .replace(/<think\b[^>]*>[\s\S]*?(?:<\/think>|^\s*think>\s*)/gim, "")
    .replace(/<think\b[^>]*>[\s\S]*/gi, "")
    .replace(/[\s\S]*^\s*think>\s*/gim, "")
    .replace(/<\/?think\b[^>]*>/gi, "")
    .replace(/[\ue000-\uf8ff\u25a0-\u25ff\u2600-\u27bf\ufffd]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanSummaryLinesRaw(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*]+|\d+[.)]|[•▪▫■□◦‣⁃])\s*/, "").trim())
    .filter(Boolean);
}

function cleanSummaryLines(text: string) {
  cleanSummaryLinesRaw(text);
  return text
    .split(/\r?\n/)
    .map((line) => cleanDisplayText(line).replace(/^\s*(?:\d+[.)]\s*)?[^\p{L}\p{N}]+/u, "").trim())
    .filter(Boolean);
}

export default function SummaryView({
  summary,
  abstractiveSummary,
  summaryError,
  summaryMode = "extractive",
  sentences,
  topTrigrams,
  topTrigramsOrder = "desc",
}: Props) {
  if (!summary) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
          <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
          </svg>
        </div>
        <p className="text-sm text-slate-400">No summary generated.</p>
      </div>
    );
  }

  const sortedSentences = sentences ? [...sentences].sort((a, b) => b.score - a.score) : [];
  const maxScore = Math.max(...sortedSentences.map((s) => s.score), 0.001);
  const wordCount = summary.split(/\s+/).length;
  const maxCount = Math.max(...(topTrigrams?.map((t) => t.count) ?? [1]), 1);
  const sortedTrigrams = [...(topTrigrams ?? [])].sort((a, b) => b.count - a.count);
  const abstractiveLines = abstractiveSummary ? cleanSummaryLines(abstractiveSummary) : [];

  return (
    <div className="space-y-7">

      <div className="flex items-center gap-2 flex-wrap">
        {[
          `${sortedSentences.length || "-"} key sentences`,
          `${wordCount} words`,
          summaryMode,
        ].map((label) => (
          <span key={label} className="text-sm font-semibold text-slate-500 bg-slate-100 rounded-full px-3 py-1">{label}</span>
        ))}
      </div>

      {summaryError && (
        <div className="rounded-xl px-4 py-3 text-sm text-amber-800" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
          {summaryError}
        </div>
      )}

      {abstractiveSummary && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
          className="rounded-2xl px-6 py-5" style={{ background: "#eff6ff", border: "1px solid #93c5fd" }}>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            <p className="text-xs font-black uppercase tracking-widest text-blue-500">AI Summary</p>
          </div>
          <div className="space-y-2">
            {abstractiveLines.map((line, i) => (
              <p key={i} className="text-base leading-relaxed text-slate-700">{line}</p>
            ))}
          </div>
        </motion.div>
      )}

      {sortedSentences.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">
            Key sentences - ranked by relevance
          </h3>
          {sortedSentences.map((item, i) => {
            const rank = i + 1;
            const rc = rankColor(rank);
            const barPct = Math.round((item.score / maxScore) * 100);
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04, duration: 0.25 }}
                className="flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:gap-4"
                style={{ background: rc.bg, border: `1px solid ${rc.border}` }}
              >
                <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-black text-white"
                  style={{ background: rc.badge, boxShadow: `0 2px 8px ${rc.badge}40` }}>
                  {rank}
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.08)" }}>
                      <motion.div
                        className="h-full rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${barPct}%` }}
                        transition={{ delay: i * 0.04 + 0.15, duration: 0.5, ease: "easeOut" }}
                        style={{ background: `linear-gradient(90deg, ${rc.badge}, ${rc.border})` }}
                      />
                    </div>
                    <span className="text-xs font-mono font-semibold flex-shrink-0" style={{ color: rc.badge }}>
                      {item.score.toFixed(3)}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: rc.text }}>{cleanDisplayText(item.sentence)}</p>

                  {item.top_trigrams && item.top_trigrams.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {item.top_trigrams.map((tg, ti) => (
                        <span key={ti} className="text-[11px] font-medium rounded-full px-2.5 py-0.5"
                          style={{ background: "rgba(255,255,255,0.6)", border: `1px solid ${rc.border}`, color: rc.text }}>
                          {cleanDisplayText(tg)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {sortedTrigrams.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.3 }}
          className="rounded-2xl px-6 py-5" style={{ background: "#fafaf9", border: "1px solid rgba(0,0,0,0.07)" }}>
          <p className="text-xs font-black uppercase tracking-widest text-slate-400 mb-4">
            Top phrases - {topTrigramsOrder === "desc" ? "most frequent first" : "least frequent first"}
          </p>
          <div className="flex flex-wrap gap-2 items-center">
            {sortedTrigrams.map((item, i) => {
              const tc = trigramColor(item.count, maxCount);
              const scale = item.count / maxCount;
              const fontSize = Math.round(11 + scale * 5);
              return (
                <span key={i} className="rounded-full px-3 py-1.5 font-semibold cursor-default"
                  style={{ fontSize, background: tc.bg, border: `1px solid ${tc.border}`, color: tc.text }}>
                  {item.trigram}
                  <span className="ml-1.5 text-[10px] opacity-50">x{item.count}</span>
                </span>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}
