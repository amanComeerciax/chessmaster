"use client";

import React, { useEffect, useState } from "react";
import { FileText, Download, Share2, Check } from "lucide-react";
import { api } from "@/lib/api";
import type { ReportData } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";

// Plain-text version of the report for sharing (Web Share API / clipboard) —
// strips the light markdown syntax the on-screen MarkdownRenderer parses.
function reportToPlainText(report: ReportData): string {
  const header = `ChessInt AI Coach Report\nGenerated ${new Date(
    report.generated_at
  ).toLocaleDateString()} · ${report.games_count} games analyzed\n\n`;
  const body = report.report_text
    .split("\n")
    .map((line) =>
      line
        .replace(/^#{1,3}\s+/, "")
        .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/, "")
        .replace(/^(\s*)[-*]\s+/, "$1- ")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
    )
    .join("\n");
  return header + body;
}

export default function ReportPage() {
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [shared, setShared] = useState(false);

  async function handleShare() {
    if (!report) return;
    const text = reportToPlainText(report);
    if (navigator.share && navigator.canShare?.({ text })) {
      try {
        await navigator.share({ title: "My ChessInt AI Coach Report", text });
      } catch {
        // user cancelled the share sheet — not an error
      }
      return;
    }
    // Desktop / unsupported browsers: copy to clipboard instead.
    await navigator.clipboard.writeText(text);
    setShared(true);
    setTimeout(() => setShared(false), 2000);
  }

  useEffect(() => {
    loadReport();
  }, []);

  async function loadReport() {
    try {
      const data = await api.getLatestReport();
      setReport(data);
    } catch {
      // no report yet
    }
    setLoading(false);
  }

  async function handleGenerate() {
    setGenerating(true);
    try {
      await api.generateReport();
      let status = await api.getReportStatus();
      while (status.status === "generating") {
        await new Promise((r) => setTimeout(r, 2000));
        status = await api.getReportStatus();
      }
      if (status.status === "error") {
        alert(`Report generation failed: ${status.error}`);
      } else {
        await loadReport();
      }
    } catch {
      alert(
        `Failed to generate report. Make sure your games have been analyzed, then try again.`
      );
    }
    setGenerating(false);
  }

  if (loading) return <ReportSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Coach Report"
        subtitle="Personalized analysis of your recurring patterns and weaknesses."
        action={
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="px-6 py-2.5 bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed text-[#160f08] text-sm font-bold rounded-xl shadow-sm transition-all"
          >
            {generating ? "Generating..." : report ? "Regenerate Report" : "Generate Report"}
          </button>
        }
      />

      {generating ? (
        <ReportGenerating />
      ) : !report ? (
        <EmptyState
          icon={FileText}
          title="Your coaching report starts here"
          description="Sync and analyze your games, then generate a report to get personalized coaching insights powered by AI."
          action={
            <button
              onClick={handleGenerate}
              className="px-6 py-2.5 bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] text-[#160f08] text-sm font-bold rounded-xl shadow-sm transition-all"
            >
              Generate Report
            </button>
          }
        />
      ) : (
        <div className="space-y-4 animate-fade-in-up">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 print:hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
              <span>
                Generated{" "}
                <span className="text-white/70">
                  {new Date(report.generated_at).toLocaleString()}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-mono text-white/70">{report.games_count}</span>{" "}
                games analyzed
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/10 hover:border-white/20 text-white/80 text-sm font-medium rounded-lg btn-press"
              >
                <Download className="w-3.5 h-3.5" /> Download PDF
              </button>
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/10 hover:border-white/20 text-white/80 text-sm font-medium rounded-lg btn-press"
              >
                {shared ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-green-400" /> Copied
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" /> Share
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Print-only header — the app chrome and buttons above are hidden
              when printing (see print:hidden), so the PDF needs its own. */}
          <div className="hidden print:block print:text-black">
            <h1 className="text-xl font-bold">ChessInt AI Coach Report</h1>
            <p className="text-sm mt-1">
              Generated {new Date(report.generated_at).toLocaleString()} ·{" "}
              {report.games_count} games analyzed
            </p>
          </div>

          <div className="surface-card p-6 sm:p-8 print:bg-white! print:text-black! print:border-none! print:shadow-none! print:**:text-black!">
            <div className="max-w-[72ch]">
              <MarkdownRenderer text={report.report_text} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportGenerating() {
  return (
    <div className="space-y-4 animate-fade-in-up" aria-busy="true">
      <div className="flex items-center gap-3 text-sm text-white/55">
        <span className="flex h-2 w-2 shrink-0 rounded-full bg-accent-400 animate-pulse" aria-hidden="true" />
        <span>Analyzing your games and writing your coaching report. This can take up to a minute.</span>
      </div>
      <div className="surface-card p-6 sm:p-8">
        <div className="skeleton" style={{ height: 28, width: 300, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "90%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "95%", borderRadius: 4 }} />
        <div className="skeleton mt-6" style={{ height: 24, width: 240, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "85%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "92%", borderRadius: 4 }} />
      </div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="skeleton" style={{ height: 32, width: 200, borderRadius: 6 }} />
          <div className="skeleton mt-2" style={{ height: 16, width: 360, borderRadius: 4 }} />
        </div>
        <div className="skeleton" style={{ height: 40, width: 160, borderRadius: 8 }} />
      </div>
      <div className="skeleton" style={{ height: 16, width: 280, borderRadius: 4 }} />
      <div className="surface-card p-6 sm:p-8">
        <div className="skeleton" style={{ height: 28, width: 300, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "90%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "95%", borderRadius: 4 }} />
        <div className="skeleton mt-6" style={{ height: 24, width: 240, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "85%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "92%", borderRadius: 4 }} />
        <div className="skeleton mt-6" style={{ height: 24, width: 200, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "88%", borderRadius: 4 }} />
      </div>
    </div>
  );
}

function renderInline(text: string) {
  // Handle **bold**, *italic*, and `code` inline formatting
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="text-white font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && !part.startsWith("**")) {
      return (
        <em key={i} className="text-white/80 italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="text-accent-300 bg-ink-800 border border-white/10 px-1.5 py-0.5 rounded text-sm font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

interface Block {
  type: "h1" | "h2" | "h3" | "hr" | "subbullet" | "bold-line" | "bullet" | "numbered" | "code" | "blank" | "paragraph";
  content: string;
  index: number;
  num?: number;
}

function parseBlocks(text: string): Block[] {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    if (line.startsWith("# ")) return { type: "h1", content: line.slice(2), index: i };
    if (line.startsWith("## ")) return { type: "h2", content: line.slice(3), index: i };
    if (line.startsWith("### ")) return { type: "h3", content: line.slice(4), index: i };
    if (line.startsWith("**") && line.endsWith("**")) return { type: "bold-line", content: line.slice(2, -2), index: i };
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return { type: "hr", content: "", index: i };
    if (line.startsWith("- ") || line.startsWith("* ")) return { type: "bullet", content: line.slice(2), index: i };
    const sub = line.match(/^\s+[-*]\s+(.*)$/);
    if (sub) return { type: "subbullet", content: sub[1], index: i };
    const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) return { type: "numbered", content: numMatch[2], index: i, num: parseInt(numMatch[1], 10) };
    if (line.startsWith("FEN:") || line.startsWith("`")) return { type: "code", content: line, index: i };
    if (line.trim() === "") return { type: "blank", content: "", index: i };
    return { type: "paragraph", content: line, index: i };
  });
}

function MarkdownRenderer({ text }: { text: string }) {
  const blocks = parseBlocks(text);
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];

    if (block.type === "hr") {
      elements.push(<hr key={`hr-${block.index}`} className="my-6 border-0 border-t border-white/10" />);
      i++;
      continue;
    }

    // Group consecutive bullet items (and nested sub-bullets) into a <ul>
    if (block.type === "bullet" || block.type === "subbullet") {
      const items: Block[] = [];
      while (i < blocks.length && (blocks[i].type === "bullet" || blocks[i].type === "subbullet")) {
        items.push(blocks[i]);
        i++;
      }
      elements.push(
        <ul key={`ul-${block.index}`} className="space-y-1.5 my-3 ml-1">
          {items.map((item) => (
            <li
              key={item.index}
              className={`text-white/80 leading-relaxed flex gap-2 ${item.type === "subbullet" ? "ml-6" : ""}`}
            >
              <span className="text-accent-400 mt-1.5 shrink-0">{item.type === "subbullet" ? "\u25E6" : "\u2022"}</span>
              <span>{renderInline(item.content)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Group consecutive numbered items into an <ol>
    if (block.type === "numbered") {
      const items: Block[] = [];
      while (i < blocks.length && blocks[i].type === "numbered") {
        items.push(blocks[i]);
        i++;
      }
      elements.push(
        <ol key={`ol-${block.index}`} className="space-y-2 my-3 ml-1 list-none counter-reset-item">
          {items.map((item, idx) => (
            <li key={item.index} className="text-white/80 leading-relaxed flex gap-3">
              <span className="text-accent-300 font-semibold font-mono text-sm mt-0.5 shrink-0 w-5 text-right">
                {item.num ?? idx + 1}.
              </span>
              <span>{renderInline(item.content)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Group consecutive code lines
    if (block.type === "code") {
      const codeLines: Block[] = [];
      while (i < blocks.length && blocks[i].type === "code") {
        codeLines.push(blocks[i]);
        i++;
      }
      elements.push(
        <pre
          key={`code-${block.index}`}
          className="text-xs font-mono text-white/70 bg-ink-800 border border-white/10 p-3 rounded-lg my-3 overflow-x-auto"
        >
          {codeLines.map((cl) => cl.content.replace(/^`|`$/g, "")).join("\n")}
        </pre>
      );
      continue;
    }

    // Skip consecutive blank lines (render at most one spacer)
    if (block.type === "blank") {
      // Only add spacer if not at the start
      if (elements.length > 0) {
        elements.push(<div key={`sp-${block.index}`} className="h-2" />);
      }
      i++;
      // Skip additional consecutive blanks
      while (i < blocks.length && blocks[i].type === "blank") i++;
      continue;
    }

    if (block.type === "h1") {
      elements.push(
        <h1 key={block.index} className="text-2xl font-bold mt-8 mb-3 text-white first:mt-0">
          {renderInline(block.content)}
        </h1>
      );
    } else if (block.type === "h2") {
      elements.push(
        <h2 key={block.index} className="text-xl font-bold mt-8 mb-3 text-white border-b border-white/10 pb-2">
          {renderInline(block.content)}
        </h2>
      );
    } else if (block.type === "h3") {
      elements.push(
        <h3 key={block.index} className="text-lg font-semibold mt-5 mb-2 text-accent-300">
          {renderInline(block.content)}
        </h3>
      );
    } else if (block.type === "bold-line") {
      elements.push(
        <p key={block.index} className="font-semibold text-white mt-4 mb-1">
          {renderInline(block.content)}
        </p>
      );
    } else if (block.type === "paragraph") {
      elements.push(
        <p key={block.index} className="text-white/80 leading-relaxed my-1.5">
          {renderInline(block.content)}
        </p>
      );
    }

    i++;
  }

  return <div className="space-y-0">{elements}</div>;
}
