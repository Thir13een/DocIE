"use client";

import { useRef, useState } from "react";

interface Props {
  onFileSelect: (file: File | null) => void;
  disabled?: boolean;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileUpload({ onFileSelect, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  const handle = (f: File) => { setFile(f); onFileSelect(f); };
  const clear = (e: React.MouseEvent) => {
    e.stopPropagation(); setFile(null); onFileSelect(null);
    if (inputRef.current) inputRef.current.value = "";
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files[0]; if (f) handle(f);
  };

  const isPdf = file?.name.toLowerCase().endsWith(".pdf");

  if (file) {
    return (
      <div
        className="flex items-center gap-3 rounded-xl px-4 py-3"
        style={{ background: "#f0fdf4", border: "1px solid #86efac" }}
      >
        <div
          className="flex-shrink-0 w-10 h-12 rounded-lg flex items-center justify-center text-xs font-bold"
          style={isPdf
            ? { background: "#fff1f2", color: "#be123c", border: "1px solid #fda4af" }
            : { background: "#eff6ff", color: "#1d4ed8", border: "1px solid #93c5fd" }}
        >
          {isPdf ? "PDF" : "TXT"}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-slate-700 truncate">{file.name}</p>
          <p className="text-xs text-slate-400 mt-0.5">{formatSize(file.size)}</p>
        </div>
        {!disabled && (
          <button
            onClick={clear}
            className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-colors"
            style={{ background: "rgba(0,0,0,0.06)" }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "rgba(0,0,0,0.12)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.background = "rgba(0,0,0,0.06)")}
          >
            <svg className="w-3 h-3 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl p-5 transition-all duration-200 sm:p-8"
      style={dragging
        ? { border: "2px dashed #6366f1", background: "#eef2ff" }
        : { border: "2px dashed #cbd5e1", background: disabled ? "rgba(0,0,0,0.02)" : "#fafaf9",
            opacity: disabled ? 0.5 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
      onMouseEnter={(e) => { if (!disabled && !dragging) (e.currentTarget as HTMLDivElement).style.borderColor = "#a5b4fc"; }}
      onMouseLeave={(e) => { if (!dragging) (e.currentTarget as HTMLDivElement).style.borderColor = "#cbd5e1"; }}
    >
      <input ref={inputRef} type="file" accept=".txt,.pdf" className="hidden" disabled={disabled}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); }} />
      <div className="w-11 h-11 rounded-xl flex items-center justify-center"
        style={{ background: "#ede9fe", border: "1px solid #c4b5fd" }}>
        <svg className="w-5 h-5" style={{ color: "#6366f1" }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
        </svg>
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-600">Drop your document here</p>
        <p className="mt-1 text-xs text-slate-400">or <span style={{ color: "#6366f1" }}>click to browse</span> - .txt or .pdf</p>
      </div>
    </div>
  );
}
