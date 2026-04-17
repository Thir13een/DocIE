"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import ExportActions from "./components/ExportActions";
import FileUpload from "./components/FileUpload";
import NERView from "./components/NERView";
import REView from "./components/REView";
import SummaryView from "./components/SummaryView";

type Tab = "ner" | "re" | "summary";
type Stage = "idle" | "entities" | "relations" | "summary" | "done";

interface ExtractionResult {
  text: string;
  entities: { text: string; label: string; start: number; end: number; color: string }[];
  relations: { subject: string; relation: string; object: string; evidence?: string | null }[];
  relation_error?: string | null;
  summary: string;
  abstractive_summary?: string | null;
  summary_error?: string | null;
  summary_mode: string;
  summary_sentences?: { sentence: string; score: number; original_index: number; top_trigrams?: string[] }[];
  top_trigrams?: { trigram: string; count: number }[];
  top_trigrams_order?: "asc" | "desc";
  warnings?: string[];
}

interface AppConfig {
  max_document_chars: number;
  max_relation_chars: number;
  groq_configured: boolean;
  ner_backend: string;
  hf_bert_available: boolean;
}

const LLM_MODELS = [
  { id: "llama-3.3-70b-versatile", label: "LLaMA 3.3 70B", desc: "Best accuracy" },
  { id: "llama-3.1-8b-instant", label: "LLaMA 3.1 8B", desc: "Fastest" },
  { id: "qwen/qwen3-32b", label: "Qwen 3 32B", desc: "Strong reasoning" },
];

const NER_ENGINES = [
  { id: "spacy_lg", label: "spaCy LG", desc: "Fast, good accuracy" },
  { id: "hf_bert", label: "BERT NER", desc: "Highest accuracy" },
];

const SUMMARY_MODES = [
  { id: "extractive", label: "Extractive", desc: "Trigram scored" },
  { id: "abstractive", label: "Abstractive", desc: "Groq bullet summary" },
  { id: "both", label: "Both", desc: "Scores + LLM" },
];

function OptionGroup<T extends string>({
  label, badge, options, value, disabled, color, onChange,
}: {
  label: string; badge: string;
  options: { id: T; label: string; desc: string; disabledMsg?: string }[];
  value: T; disabled: boolean; color: string;
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">{label}</p>
        <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-black/5 text-slate-400">{badge}</span>
      </div>
      <div className="space-y-1">
        {options.map((opt) => {
          const isDisabled = disabled || !!opt.disabledMsg;
          const isSelected = value === opt.id;
          return (
            <button
              key={opt.id} type="button" disabled={isDisabled}
              onClick={() => onChange(opt.id as T)}
              className="w-full flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-40"
              style={isSelected
                ? { backgroundColor: color + "0f", borderColor: color + "50", boxShadow: `0 0 0 1px ${color}20` }
                : { borderColor: "rgba(0,0,0,0.07)", backgroundColor: "rgba(255,255,255,0.6)" }}
            >
              <div
                className="flex-shrink-0 w-2 h-2 rounded-full border-2 transition-all"
                style={isSelected
                  ? { backgroundColor: color, borderColor: color }
                  : { borderColor: "#cbd5e1" }}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-none mb-1" style={{ color: isSelected ? color : "#1e293b" }}>{opt.label}</p>
                <p className="text-xs text-slate-400 leading-none">{opt.disabledMsg ?? opt.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const EXTRACTION_STEPS = [
  {
    key: "entities",
    label: "Named Entities",
    desc: "Running spaCy NER to identify people, organisations, locations, dates and more",
    color: "#059669",
    bg: "#d1fae5",
    border: "#6ee7b7",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
      </svg>
    ),
  },
  {
    key: "relations",
    label: "Relation Extraction",
    desc: "Calling Groq LLaMA-3.3-70B to find semantic relationships between entities",
    color: "#4f46e5",
    bg: "#ede9fe",
    border: "#c4b5fd",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
      </svg>
    ),
  },
  {
    key: "summary",
    label: "Summarisation",
    desc: "Scoring sentences by trigram frequency to extract the most informative content",
    color: "#0284c7",
    bg: "#dbeafe",
    border: "#93c5fd",
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25H12" />
      </svg>
    ),
  },
];

function ExtractionProgress({ stage, progress, elapsed, fileName }: { stage: Stage; progress: number; elapsed: number; fileName: string }) {
  const stageIdx = EXTRACTION_STEPS.findIndex((s) => s.key === stage);
  const activeStep = EXTRACTION_STEPS[stageIdx] ?? EXTRACTION_STEPS[0];
  const pct = Math.min(Math.round(progress), 100);

  const fmtElapsed = elapsed < 60 ? `${elapsed}s` : `${Math.floor(elapsed / 60)}m ${elapsed % 60}s`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center px-2 py-8 sm:px-6 sm:py-12 lg:py-16"
    >
      <div className="mb-7 flex max-w-full items-center gap-2 rounded-full px-4 py-2 sm:mb-10" style={{ background: "#f1f5f9", border: "1px solid #e2e8f0" }}>
        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <span className="max-w-[220px] truncate text-xs font-semibold text-slate-500 sm:max-w-[320px]">{fileName}</span>
      </div>

      <div className="mb-9 flex w-full max-w-xl items-center gap-0 sm:mb-12">
        {EXTRACTION_STEPS.map((step, i) => {
          const isDone = i < stageIdx;
          const isActive = i === stageIdx;
          return (
            <div key={step.key} className="flex items-center flex-1 last:flex-none">
              <div className="relative flex-shrink-0">
                {isActive && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{ background: step.color + "30" }}
                    animate={{ scale: [1, 1.6, 1], opacity: [0.6, 0, 0.6] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
                <div
                  className="relative z-10 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-500 sm:h-12 sm:w-12"
                  style={isDone
                    ? { background: step.color, color: "#fff", border: `2px solid ${step.color}` }
                    : isActive
                      ? { background: step.bg, color: step.color, border: `2px solid ${step.color}`, boxShadow: `0 0 0 4px ${step.color}20` }
                      : { background: "#f8fafc", color: "#cbd5e1", border: "2px solid #e2e8f0" }}
                >
                  {isDone ? (
                    <svg className="h-4 w-4 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : step.icon}
                </div>
              </div>

              {i < EXTRACTION_STEPS.length - 1 && (
                <div className="flex-1 h-0.5 mx-1 rounded-full overflow-hidden" style={{ background: "#e2e8f0" }}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: EXTRACTION_STEPS[i].color }}
                    initial={{ width: "0%" }}
                    animate={{ width: isDone ? "100%" : "0%" }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="-mt-8 mb-8 flex w-full max-w-xl sm:-mt-10 sm:mb-10">
        {EXTRACTION_STEPS.map((step, i) => {
          const isDone = i < stageIdx;
          const isActive = i === stageIdx;
          return (
            <div key={step.key} className="flex-1 flex flex-col items-center text-center px-1" style={i === EXTRACTION_STEPS.length - 1 ? { flexGrow: 0, width: "3rem" } : {}}>
              <p className="mt-2 text-[10px] font-bold leading-tight sm:text-xs" style={{ color: isActive ? step.color : isDone ? "#64748b" : "#cbd5e1" }}>{step.label}</p>
            </div>
          );
        })}
      </div>

      <div className="mb-4 w-full max-w-xl">
        <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-sm font-semibold text-slate-600">{activeStep.label}</span>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>{fmtElapsed} elapsed</span>
            <span className="font-bold tabular-nums" style={{ color: activeStep.color }}>{pct}%</span>
          </div>
        </div>
        <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ background: "#f1f5f9" }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: `linear-gradient(90deg, ${activeStep.color}, ${activeStep.border})` }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.p
          key={stage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="max-w-sm text-center text-sm text-slate-400"
        >
          {activeStep.desc}
        </motion.p>
      </AnimatePresence>
    </motion.div>
  );
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [model, setModel] = useState("llama-3.3-70b-versatile");
  const [nerEngine, setNerEngine] = useState("spacy_lg");
  const [summaryMode, setSummaryMode] = useState("extractive");
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("ner");
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const stageTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const loading = stage !== "idle" && stage !== "done";

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
    fetch(`${apiUrl}/config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AppConfig | null) => setConfig(d))
      .catch(() => setConfig(null));
  }, []);

  const clearStageTimers = () => { stageTimers.current.forEach(clearTimeout); stageTimers.current = []; };

  const stopTimers = () => {
    clearStageTimers();
    if (progressTimer.current) { clearInterval(progressTimer.current); progressTimer.current = null; }
    if (elapsedTimer.current) { clearInterval(elapsedTimer.current); elapsedTimer.current = null; }
  };

  const animateProgressTo = (ceiling: number) => {
    if (progressTimer.current) clearInterval(progressTimer.current);
    progressTimer.current = setInterval(() => {
      setProgress((p) => {
        const gap = ceiling - p;
        if (gap <= 0.5) return p;
        return p + Math.max(gap * 0.06, 0.3);
      });
    }, 80);
  };

  const handleExtract = async () => {
    if (!file) return;
    setError(null); setResult(null); setProgress(0); setElapsed(0);
    stopTimers();
    setStage("entities");
    animateProgressTo(30);

    elapsedTimer.current = setInterval(() => setElapsed((s) => s + 1), 1000);

    stageTimers.current = [
      setTimeout(() => { setStage("relations"); animateProgressTo(62); }, 900),
      setTimeout(() => { setStage("summary");   animateProgressTo(88); }, 1800),
    ];

    const form = new FormData();
    form.append("file", file); form.append("model_override", model);
    form.append("ner_engine", nerEngine); form.append("summary_mode", summaryMode);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const res = await fetch(`${apiUrl}/extract`, { method: "POST", body: form });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Extraction failed."); }
      const data: ExtractionResult = await res.json();
      stopTimers();
      setProgress(100);
      setResult(data); setActiveTab("ner"); setStage("done");
    } catch (e: unknown) {
      stopTimers();
      setError(e instanceof Error ? e.message : "Unknown error."); setStage("idle"); setProgress(0);
    }
  };

  const tabs: { id: Tab; label: string; shortLabel: string; count?: number; color: string; accent: string }[] = [
    { id: "ner", label: "Named Entities", shortLabel: "Entities", count: result?.entities.length, color: "#059669", accent: "#d1fae5" },
    { id: "re", label: "Relations", shortLabel: "Relations", count: result?.relations.length, color: "#4f46e5", accent: "#ede9fe" },
    { id: "summary", label: "Summary", shortLabel: "Summary", color: "#0284c7", accent: "#dbeafe" },
  ];

  const nerEngineOptions = NER_ENGINES.map((e) => ({
    ...e,
    disabledMsg: e.id === "hf_bert" && config?.hf_bert_available === false ? "Rebuild with NER_BACKEND=huggingface" : undefined,
  }));

  const SIDEBAR_GLASS = {
    background: "rgba(255,255,255,0.88)",
    backdropFilter: "blur(24px) saturate(180%)",
    boxShadow: "0 8px 40px rgba(99,102,241,0.10), 0 2px 8px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,1)",
    border: "1px solid rgba(255,255,255,0.95)",
  };

  return (
    <div className="min-h-screen" style={{ color: "#0f0e17" }}>

      <header
        className="sticky top-0 z-50 flex items-center justify-between gap-3 px-4 py-3 sm:px-6"
        style={{ background: "rgba(247,245,255,0.85)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.07)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg,#6366f1,#8b5cf6)", boxShadow: "0 4px 12px rgba(99,102,241,0.35)" }}
          >D</div>
          <div>
            <h1 className="text-sm font-bold leading-none tracking-tight text-slate-800">DocIE</h1>
            <p className="hidden text-[10px] text-slate-400 mt-0.5 sm:block">Document Information Extraction</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {config && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full" style={config.groq_configured ? { background: "#10b981", boxShadow: "0 0 5px #10b981" } : { background: "#cbd5e1" }} />
              Groq {config.groq_configured ? "connected" : "not configured"}
            </div>
          )}
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-57px)] flex-col items-stretch lg:flex-row">

        <motion.div
          initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="w-full flex-shrink-0 p-3 lg:sticky lg:top-14 lg:h-[calc(100vh-56px)] lg:w-[320px] xl:w-[370px]"
        >
          <div className="rounded-2xl h-full flex flex-col overflow-hidden"
            style={{ ...SIDEBAR_GLASS, WebkitFontSmoothing: "antialiased", MozOsxFontSmoothing: "grayscale" }}>

            <div className="grid flex-1 gap-4 overflow-y-auto p-4 sm:grid-cols-2 sm:p-5 lg:block lg:space-y-5">
              <OptionGroup label="Entity Engine" badge="NER" options={nerEngineOptions} value={nerEngine} disabled={loading} color="#059669" onChange={setNerEngine} />
              <hr className="hidden lg:block" style={{ borderColor: "rgba(0,0,0,0.06)" }} />
              <OptionGroup label="Relation Model" badge="Groq" options={LLM_MODELS} value={model} disabled={loading} color="#4f46e5" onChange={setModel} />
              <hr className="hidden lg:block" style={{ borderColor: "rgba(0,0,0,0.06)" }} />
              <OptionGroup label="Summary Mode" badge="SUM" options={SUMMARY_MODES} value={summaryMode} disabled={loading} color="#0284c7" onChange={setSummaryMode} />
              <hr className="hidden lg:block" style={{ borderColor: "rgba(0,0,0,0.06)" }} />
              <FileUpload onFileSelect={setFile} disabled={loading} />
            </div>

            <div className="flex-shrink-0 p-4 space-y-3" style={{ borderTop: "1px solid rgba(0,0,0,0.06)", background: "rgba(248,247,255,0.6)" }}>
              <button
                onClick={handleExtract} disabled={!file || loading}
                className="w-full animate-gradient rounded-xl py-2.5 text-sm font-bold text-white tracking-wide disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                style={{
                  background: "linear-gradient(135deg,#6366f1 0%,#8b5cf6 50%,#6366f1 100%)",
                  boxShadow: !loading && file ? "0 4px 20px rgba(99,102,241,0.4), 0 1px 4px rgba(99,102,241,0.2)" : undefined,
                }}
              >
                {loading ? "Processing..." : "Extract"}
              </button>

              {error && (
                <div className="flex gap-2 rounded-xl px-3 py-2.5 text-xs text-red-700" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
                  <svg className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                  {error}
                </div>
              )}
              {result?.warnings?.length ? (
                <div className="rounded-xl px-3 py-2.5 text-xs text-amber-800 space-y-0.5" style={{ background: "#fffbeb", border: "1px solid #fde68a" }}>
                  {result.warnings.map((w) => <p key={w}>{w}</p>)}
                </div>
              ) : null}
            </div>

          </div>
        </motion.div>

        <main className={`flex-1 min-w-0 px-4 py-5 sm:px-6 lg:px-8 ${loading ? "flex min-h-[55vh] items-center justify-center lg:min-h-0" : ""}`}>
          {!result && !loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center gap-6 py-16 text-center sm:py-24">
              <div className="flex flex-wrap justify-center gap-4 sm:gap-6">
                {[{ label: "NER", color: "#059669", bg: "#d1fae5", desc: "Named Entities" },
                  { label: "RE", color: "#4f46e5", bg: "#ede9fe", desc: "Relations" },
                  { label: "SUM", color: "#0284c7", bg: "#dbeafe", desc: "Summary" }].map(({ label, color, bg, desc }) => (
                  <div key={label} className="flex flex-col items-center gap-2">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl text-sm font-bold sm:h-16 sm:w-16"
                      style={{ background: bg, color, boxShadow: `0 4px 16px ${color}20` }}>{label}</div>
                    <span className="text-xs text-slate-400">{desc}</span>
                  </div>
                ))}
              </div>
              <div>
                <p className="text-lg font-semibold text-slate-600">Upload a document to get started</p>
                <p className="text-sm text-slate-400 mt-1">Configure options on the left, then hit Extract</p>
              </div>
            </motion.div>
          )}

          {loading && (
            <div className="w-full max-w-3xl mx-auto">
              <ExtractionProgress stage={stage} progress={progress} elapsed={elapsed} fileName={file?.name ?? ""} />
            </div>
          )}

          <AnimatePresence mode="wait">
          {result && (
            <motion.div key="results" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} className="space-y-0">
              <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="grid w-full grid-cols-3 gap-1.5 lg:w-auto lg:flex lg:items-end">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id} onClick={() => setActiveTab(tab.id)}
                      className="relative flex min-w-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-sm font-semibold transition-all sm:gap-2 sm:px-4 lg:px-5"
                      style={activeTab === tab.id
                        ? { color: tab.color, background: tab.accent, borderColor: tab.color + "66" }
                        : { color: "#64748b", background: "rgba(255,255,255,0.72)", borderColor: "rgba(226,232,240,0.95)" }}
                    >
                      <span className="truncate">
                        <span className="sm:hidden">{tab.shortLabel}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </span>
                      {tab.count !== undefined && (
                        <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold sm:px-2"
                          style={activeTab === tab.id
                            ? { background: tab.color + "20", color: tab.color }
                            : { background: "rgba(0,0,0,0.06)", color: "#94a3b8" }}>
                          {tab.count}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <ExportActions result={result} />
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="pt-2">
                  {activeTab === "ner" && (
                    <NERView text={result.text} entities={result.entities}
                      onEntitiesChange={(entities) => setResult((c) => c ? { ...c, entities } : c)} />
                  )}
                  {activeTab === "re" && <REView relations={result.relations} error={result.relation_error} />}
                  {activeTab === "summary" && (
                    <SummaryView
                      text={result.text} summary={result.summary}
                      abstractiveSummary={result.abstractive_summary}
                      summaryError={result.summary_error} summaryMode={result.summary_mode}
                      sentences={result.summary_sentences} topTrigrams={result.top_trigrams}
                      topTrigramsOrder={result.top_trigrams_order}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>
          )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
