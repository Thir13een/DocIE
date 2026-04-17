"use client";

interface Entity { text: string; label: string; start: number; end: number; color: string }
interface Relation { subject: string; relation: string; object: string; evidence?: string | null }
interface SummarySentence { sentence: string; score: number; original_index: number; top_trigrams?: string[] }

interface Props {
  result: {
    text: string;
    entities: Entity[];
    relations: Relation[];
    summary: string;
    summary_sentences?: SummarySentence[];
    top_trigrams?: { trigram: string; count: number }[];
  };
}

function download(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

function csvCell(v: string | number | null | undefined) {
  return `"${String(v ?? "").replaceAll('"', '""')}"`;
}

export default function ExportActions({ result }: Props) {
  const exports = [
    {
      label: "JSON",
      action: () => download("docie-results.json", JSON.stringify(result, null, 2), "application/json"),
    },
    {
      label: "Entities",
      action: () => {
        const rows = [["text", "label", "start", "end"], ...result.entities.map((e) => [e.text, e.label, e.start, e.end])];
        download("docie-entities.csv", rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
      },
    },
    {
      label: "Relations",
      action: () => {
        const rows = [["subject", "relation", "object", "evidence"], ...result.relations.map((r) => [r.subject, r.relation, r.object, r.evidence ?? ""])];
        download("docie-relations.csv", rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
      },
    },
    {
      label: "Report",
      action: () => {
        const md = ["# DocIE Report", "", "## Summary", result.summary, "", "## Entities",
          ...result.entities.map((e) => `- **${e.text}** (${e.label})`), "", "## Relations",
          ...result.relations.map((r) => `- **${r.subject}** --${r.relation}--> **${r.object}**${r.evidence ? ` - ${r.evidence}` : ""}`)].join("\n");
        download("docie-report.md", md, "text/markdown");
      },
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5 pb-1 sm:justify-end">
      {exports.map(({ label, action }) => (
        <button
          key={label} type="button" onClick={action}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all"
          style={{ background: "#f1f5f9", border: "1px solid #e2e8f0", color: "#64748b" }}
          onMouseEnter={(e) => { const b = e.currentTarget as HTMLButtonElement; b.style.background = "#e2e8f0"; b.style.color = "#1e293b"; }}
          onMouseLeave={(e) => { const b = e.currentTarget as HTMLButtonElement; b.style.background = "#f1f5f9"; b.style.color = "#64748b"; }}
        >
          Download {label}
        </button>
      ))}
    </div>
  );
}
