"use client";

import { useEffect, useRef } from "react";

const LLM_MODELS = [
  { id: "llama-3.3-70b-versatile", label: "LLaMA 3.3 70B",  desc: "Best accuracy",      price: "$0.59/$0.79" },
  { id: "llama-3.1-8b-instant",    label: "LLaMA 3.1 8B",   desc: "Fastest & cheapest", price: "$0.05/$0.08" },
  { id: "qwen/qwen3-32b",          label: "Qwen 3 32B",      desc: "Strong reasoning",   price: "$0.29/$0.59" },
];

const NER_ENGINES = [
  { id: "spacy_lg", label: "spaCy LG",  desc: "Fast, good accuracy",  badge: "spaCy" },
  { id: "hf_bert",  label: "BERT NER",  desc: "Highest accuracy",     badge: "HuggingFace" },
];

interface Props {
  open: boolean;
  onClose: () => void;
  model: string;
  onModelChange: (model: string) => void;
  nerEngine: string;
  onNerEngineChange: (engine: string) => void;
}

export default function SettingsPanel({ open, onClose, model, onModelChange, nerEngine, onNerEngineChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/40 backdrop-blur-sm">
      <div
        ref={ref}
        className="mt-16 mr-4 w-80 bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-700">
          <div>
            <h3 className="text-sm font-semibold text-white">Settings</h3>
            <p className="text-xs text-zinc-500 mt-0.5">Configure extraction models</p>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 flex items-center justify-center transition-colors"
          >
            <svg className="w-3.5 h-3.5 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* NER engine selection */}
        <div className="px-5 pt-5 pb-3 space-y-2">
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wide mb-3">
            NER Engine
          </p>
          {NER_ENGINES.map((e) => (
            <button
              key={e.id}
              onClick={() => onNerEngineChange(e.id)}
              className={`w-full flex items-start gap-3 px-4 py-3 rounded-xl border transition-all text-left
                ${nerEngine === e.id
                  ? "border-emerald-500 bg-emerald-950/40"
                  : "border-zinc-700 hover:border-zinc-600 bg-zinc-800/50"
                }`}
            >
              <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center
                ${nerEngine === e.id ? "border-emerald-400" : "border-zinc-600"}`}>
                {nerEngine === e.id && <div className="w-2 h-2 rounded-full bg-emerald-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-100">{e.label}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{e.desc}</p>
              </div>
              <span className="text-[10px] text-zinc-500 font-mono flex-shrink-0 mt-0.5">{e.badge}</span>
            </button>
          ))}
        </div>

        <div className="mx-5 border-t border-zinc-800" />

        {/* LLM model selection */}
        <div className="px-5 pt-3 pb-5 space-y-2">
          <p className="text-xs font-medium text-zinc-400 uppercase tracking-wide mb-3">
            Relation Extraction Model
          </p>
          {LLM_MODELS.map((m) => (
            <button
              key={m.id}
              onClick={() => onModelChange(m.id)}
              className={`w-full flex items-start gap-3 px-4 py-3 rounded-xl border transition-all text-left
                ${model === m.id
                  ? "border-indigo-500 bg-indigo-950/40"
                  : "border-zinc-700 hover:border-zinc-600 bg-zinc-800/50"
                }`}
            >
              <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center
                ${model === m.id ? "border-indigo-400" : "border-zinc-600"}`}>
                {model === m.id && <div className="w-2 h-2 rounded-full bg-indigo-400" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-zinc-100">{m.label}</p>
                <p className="text-xs text-zinc-500 mt-0.5">{m.desc}</p>
              </div>
              <span className="text-xs text-zinc-500 font-mono flex-shrink-0">{m.price}</span>
            </button>
          ))}
          <p className="text-xs text-zinc-600 pt-1">Price per 1M tokens (input/output)</p>
        </div>
      </div>
    </div>
  );
}
