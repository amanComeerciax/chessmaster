"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Chess } from "chess.js";
import { FileText, Download, Share2, Check, ChevronDown } from "lucide-react";
import { api } from "@/lib/api";
import type { MistakeOut, ReportData, ReportPriority } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import InsightCard from "@/components/insight/InsightCard";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import MoveBoard from "@/components/insight/MoveBoard";
import {
  parseReport,
  reportToPlainText,
  type Block,
} from "@/lib/reportBlocks";

const POLL_MS = 2000;
/** Stop polling after this many status checks (about four minutes). */
const MAX_POLLS = 120;
/** Stop polling after this many status requests fail in a row. */
const MAX_STATUS_FAILURES = 3;

const ACTION_ROUTES: Record<string, string> = {
  puzzles: "/puzzles",
  openings: "/openings",
  endgame: "/endgame",
  time_management: "/time-management",
  weaknesses: "/weaknesses",
  games: "/games",
};
const FALLBACK_ACTION = "weaknesses";

type QuotaInfo = { used: number; limit: number; remaining: number | null; unlimited: boolean };
type GenError = { kind: "failed" } | { kind: "quota"; used: number; limit: number };

function toCardMistake(m: MistakeOut, locale: string): MistakeCardMistake {
  const d = m.played_at ? new Date(m.played_at) : null;
  return {
    game_id: m.game_id,
    move_number: m.move_number,
    fen_before: m.fen_before,
    move_uci: m.move_uci,
    move_san: m.move_san,
    best_move_uci: m.best_move_uci,
    best_move_san: m.best_move_san,
    refutation_uci: m.refutation_uci,
    eval_before: m.eval_before,
    eval_after: m.eval_after,
    centipawn_loss: m.centipawn_loss,
    tactical_motifs: m.tactical_motifs,
    classification: m.classification,
    player_color: m.player_color === "black" ? "black" : "white",
    opponent: m.opponent ?? undefined,
    date: d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(locale) : undefined,
  };
}

function validFen(fen: string): boolean {
  try {
    new Chess(fen);
    return true;
  } catch {
    return false;
  }
}

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export default function ReportPage() {
  const t = useTranslations("report");
  const tl = useTranslations("language");
  const locale = useLocale();

  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [shared, setShared] = useState(false);
  const [error, setError] = useState<GenError | null>(null);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [openState, setOpenState] = useState<Record<string, boolean>>({});

  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wake = useRef<(() => void) | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
      clearTimeout(copiedTimer.current);
      wake.current?.();
    };
  }, []);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      wake.current = resolve;
      timer.current = setTimeout(resolve, ms);
    });

  const refreshQuota = useCallback(async () => {
    try {
      const q = await api.getReportQuota();
      if (alive.current) setQuota(q);
    } catch {
      // The count is a nicety; the page works without it.
    }
  }, []);

  const loadReport = useCallback(async () => {
    try {
      const data = await api.getLatestReport();
      if (alive.current) setReport(data);
    } catch {
      // no report yet
    }
  }, []);

  useEffect(() => {
    (async () => {
      await Promise.all([loadReport(), refreshQuota()]);
      if (alive.current) setLoading(false);
    })();
  }, [loadReport, refreshQuota]);

  async function handleGenerate() {
    if (generating) return;
    setError(null);
    setGenerating(true);
    try {
      const res = await api.generateReport(locale);
      if (!alive.current) return;
      if (res?.quota_exceeded) {
        setError({ kind: "quota", used: res.used ?? 0, limit: res.limit ?? 0 });
        void refreshQuota();
        return;
      }

      let failures = 0;
      let polls = 0;
      for (;;) {
        if (!alive.current) return;
        let state: string | null = null;
        try {
          state = (await api.getReportStatus()).status;
          failures = 0;
        } catch {
          failures += 1;
          if (failures >= MAX_STATUS_FAILURES) {
            setError({ kind: "failed" });
            return;
          }
        }
        if (!alive.current) return;
        if (state === "done") break;
        if (state === "error") {
          setError({ kind: "failed" });
          return;
        }
        polls += 1;
        if (polls >= MAX_POLLS) {
          setError({ kind: "failed" });
          return;
        }
        await sleep(POLL_MS);
      }
      await loadReport();
      void refreshQuota();
    } catch {
      if (alive.current) setError({ kind: "failed" });
    } finally {
      if (alive.current) setGenerating(false);
    }
  }

  async function handleShare() {
    if (!report) return;
    const text = reportToPlainText(report, {
      title: t("shareTitle"),
      meta: metaLine(report),
    });
    if (navigator.share && navigator.canShare?.({ text })) {
      try {
        await navigator.share({ title: t("shareTitle"), text });
      } catch {
        // user cancelled the share sheet: not an error
      }
      return;
    }
    // Desktop / unsupported browsers: copy to clipboard instead.
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    setShared(true);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setShared(false), 2000);
  }

  function metaLine(r: ReportData) {
    return `${t("generatedOn", { date: new Date(r.generated_at).toLocaleString(locale) })} · ${t(
      "gamesAnalyzed",
      { count: r.games_count },
    )}`;
  }

  if (loading) return <ReportSkeleton />;

  const priorities = report?.priorities ?? [];
  const langName = (code: string) => (tl.has(code) ? tl(code) : code);
  const mismatch = !!report?.locale && report.locale !== locale;

  const generateButton = (
    <button
      type="button"
      onClick={handleGenerate}
      disabled={generating}
      className="btn-press min-h-11 rounded-lg bg-accent-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {generating ? t("generating") : report ? t("regenerate") : t("generate")}
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} action={generateButton} />

      {quota && !quota.unlimited && quota.limit > 0 && quota.remaining !== null && (
        <p data-testid="report-quota" className="text-xs text-white/55 print:hidden">
          {t("quota", { remaining: quota.remaining, limit: quota.limit })}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/75 print:hidden"
        >
          {error.kind === "quota"
            ? t("errors.quota", { used: error.used, limit: error.limit })
            : t("errors.failed")}
        </div>
      )}

      {generating && (
        <div role="status" className="print:hidden">
          {report ? (
            <p className="flex items-center gap-3 text-sm text-white/55">
              <span className="flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent-400" aria-hidden="true" />
              {t("generatingNote")}
            </p>
          ) : (
            <ReportGenerating note={t("generatingNote")} />
          )}
        </div>
      )}

      {!report && !generating ? (
        <EmptyState
          icon={FileText}
          title={t("empty.title")}
          description={t("empty.body")}
          action={
            <button
              type="button"
              onClick={handleGenerate}
              className="btn-press min-h-11 rounded-lg bg-accent-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-accent-500"
            >
              {t("generate")}
            </button>
          }
        />
      ) : report ? (
        <div className="animate-fade-in-up space-y-6">
          <PageAnswer
            question={t("question")}
            answer={priorities[0]?.title?.trim() || t("answerFallback")}
            tone="neutral"
          />

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 print:hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/45">
              <span>{metaLine(report)}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-press inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm font-medium text-white/80 hover:border-white/20"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" /> {t("downloadPdf")}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="btn-press inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-sm font-medium text-white/80 hover:border-white/20"
              >
                {shared ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-green-400" aria-hidden="true" /> {t("copied")}
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> {t("share")}
                  </>
                )}
              </button>
            </div>
          </div>

          {mismatch && (
            <p data-testid="report-locale-note" className="text-sm text-white/55 print:hidden">
              {t("otherLanguage", {
                language: langName(report.locale as string),
                current: langName(locale),
              })}
            </p>
          )}

          {/* Print-only header: the app chrome and buttons are hidden when
              printing, so the PDF needs its own. */}
          <div className="hidden print:block print:text-black">
            <p className="text-xl font-bold">{t("shareTitle")}</p>
            <p className="mt-1 text-sm">{metaLine(report)}</p>
          </div>

          {priorities.length > 0 && (
            <section
              aria-labelledby="report-priorities"
              className="space-y-3 print:bg-white! print:text-black! print:**:text-black!"
            >
              <h2 id="report-priorities" className="text-lg font-semibold text-white">
                {t("priorities.title", { count: priorities.length })}
              </h2>
              <div className="space-y-4">
                {priorities.map((p, i) => (
                  <PriorityCard key={`${i}-${p.title}`} priority={p} locale={locale} />
                ))}
              </div>
            </section>
          )}

          <FullReport
            report={report}
            hasPriorities={priorities.length > 0}
            openState={openState}
            setOpenState={setOpenState}
            heading={priorities.length > 0 ? t("fullReport") : null}
          />
        </div>
      ) : null}
    </div>
  );
}

function PriorityCard({ priority, locale }: { priority: ReportPriority; locale: string }) {
  const t = useTranslations("report");
  const key = priority.action_key in ACTION_ROUTES ? priority.action_key : FALLBACK_ACTION;
  return (
    <InsightCard
      tone="warn"
      headline={priority.title}
      detail={priority.why || undefined}
      evidence={
        priority.example ? (
          <MistakeCard mistake={toCardMistake(priority.example, locale)} compact hideGameLink />
        ) : undefined
      }
      action={{ label: t(`priorities.action.${key}`), href: ACTION_ROUTES[key] }}
    />
  );
}

function FullReport({
  report,
  hasPriorities,
  openState,
  setOpenState,
  heading,
}: {
  report: ReportData;
  hasPriorities: boolean;
  openState: Record<string, boolean>;
  setOpenState: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  heading: string | null;
}) {
  const parsed = React.useMemo(() => parseReport(report.report_text), [report.report_text]);
  const collapsedByDefault = hasPriorities;

  return (
    <section
      aria-label={heading ?? undefined}
      className="surface-card p-6 sm:p-8 print:border-none! print:bg-white! print:text-black! print:shadow-none! print:**:text-black!"
    >
      {heading && <h2 className="mb-4 text-lg font-semibold text-white">{heading}</h2>}
      <div className="max-w-[72ch]">
        <Blocks blocks={parsed.intro} positions={report.positions} />
        {parsed.sections.map((s) => {
          const isOpen = openState[s.id] ?? !collapsedByDefault;
          const panelId = `${s.id}-panel`;
          return (
            <div key={s.id} className="border-b border-white/10 last:border-b-0">
              <h3 className="text-lg font-semibold text-white">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenState((prev) => ({ ...prev, [s.id]: !isOpen }))}
                  className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
                >
                  <span>{s.title}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-5 w-5 shrink-0 text-white/60 transition-transform print:hidden ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>
              </h3>
              <div id={panelId} className={`pb-4 ${isOpen ? "" : "hidden"} print:block`}>
                <Blocks blocks={s.blocks} positions={report.positions} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ReportGenerating({ note }: { note: string }) {
  return (
    <div className="animate-fade-in-up space-y-4" aria-busy="true">
      <div className="flex items-center gap-3 text-sm text-white/55">
        <span className="flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent-400" aria-hidden="true" />
        <span>{note}</span>
      </div>
      <div className="surface-card p-6 sm:p-8" aria-hidden="true">
        <div className="skeleton" style={{ height: 28, width: 300, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "90%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "95%", borderRadius: 4 }} />
        <div className="skeleton mt-6" style={{ height: 24, width: 240, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: "85%", borderRadius: 4 }} />
      </div>
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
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
        <div className="skeleton mt-6" style={{ height: 24, width: 240, borderRadius: 6 }} />
        <div className="skeleton mt-4" style={{ height: 16, width: "100%", borderRadius: 4 }} />
      </div>
    </div>
  );
}

function renderInline(text: string) {
  // Handle **bold**, *italic*, and `code` inline formatting
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && !part.startsWith("**") && part.length > 2) {
      return (
        <em key={i} className="italic text-white/80">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={i} className="rounded border border-white/10 bg-ink-800 px-1.5 py-0.5 font-mono text-sm text-accent-300">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

/** One cited position: the player's move (bad) and the better move (good), seen from the player's side. */
function PositionBoard({ mistake }: { mistake: MistakeOut }) {
  const t = useTranslations("report");
  if (!mistake?.fen_before || !validFen(mistake.fen_before)) return null;

  const played = mistake.move_uci?.toLowerCase() ?? "";
  const best = mistake.best_move_uci?.toLowerCase() ?? "";
  const playedOk = UCI.test(played);
  const bestOk = UCI.test(best) && best !== played;
  const arrows = [
    ...(playedOk ? [{ from: played.slice(0, 2), to: played.slice(2, 4), tone: "bad" as const }] : []),
    ...(bestOk ? [{ from: best.slice(0, 2), to: best.slice(2, 4), tone: "good" as const }] : []),
  ];
  const highlights = [
    ...(playedOk ? [{ square: played.slice(2, 4), tone: "bad" as const }] : []),
    ...(bestOk ? [{ square: best.slice(2, 4), tone: "good" as const }] : []),
  ];
  const playedSan = mistake.move_san || mistake.move_uci;
  const bestSan = bestOk ? mistake.best_move_san || mistake.best_move_uci : null;
  // move_number is a 1-based ply; show the full-move number.
  const params = { n: Math.ceil(mistake.move_number / 2), played: playedSan, best: bestSan ?? "" };

  return (
    <figure data-testid="report-position" className="my-4 max-w-[320px]">
      <MoveBoard
        fen={mistake.fen_before}
        orientation={mistake.player_color === "black" ? "black" : "white"}
        arrows={arrows}
        highlights={highlights}
        ariaLabel={bestSan ? t("position.alt", params) : t("position.altNoBest", params)}
        legend
      />
      <figcaption className="mt-2 text-xs text-white/60">
        {bestSan ? t("position.caption", params) : t("position.captionNoBest", params)}
      </figcaption>
    </figure>
  );
}

function Blocks({
  blocks,
  positions,
}: {
  blocks: Block[];
  positions: ReportData["positions"];
}) {
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < blocks.length) {
    const block = blocks[i];

    if (block.type === "position") {
      const m = block.posId !== undefined ? positions?.[String(block.posId)] : undefined;
      if (m) elements.push(<PositionBoard key={`pos-${block.index}`} mistake={m} />);
      i++;
      continue;
    }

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
        <ul key={`ul-${block.index}`} className="my-3 ml-1 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.index}
              className={`flex gap-2 leading-relaxed text-white/80 ${item.type === "subbullet" ? "ml-6" : ""}`}
            >
              <span className="mt-1.5 shrink-0 text-accent-400" aria-hidden="true">
                {item.type === "subbullet" ? "◦" : "•"}
              </span>
              <span>{renderInline(item.content)}</span>
            </li>
          ))}
        </ul>,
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
        <ol key={`ol-${block.index}`} className="my-3 ml-1 list-none space-y-2">
          {items.map((item, idx) => (
            <li key={item.index} className="flex gap-3 leading-relaxed text-white/80">
              <span className="mt-0.5 w-5 shrink-0 text-right font-mono text-sm font-semibold text-accent-300">
                {item.num ?? idx + 1}.
              </span>
              <span>{renderInline(item.content)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Group consecutive code lines (old reports: FEN lines)
    if (block.type === "code") {
      const codeLines: Block[] = [];
      while (i < blocks.length && blocks[i].type === "code") {
        codeLines.push(blocks[i]);
        i++;
      }
      elements.push(
        <pre
          key={`code-${block.index}`}
          className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-ink-800 p-3 font-mono text-xs text-white/70"
        >
          {codeLines.map((cl) => cl.content.replace(/^`|`$/g, "")).join("\n")}
        </pre>,
      );
      continue;
    }

    // At most one spacer for consecutive blank lines
    if (block.type === "blank") {
      if (elements.length > 0) {
        elements.push(<div key={`sp-${block.index}`} className="h-2" />);
      }
      i++;
      while (i < blocks.length && blocks[i].type === "blank") i++;
      continue;
    }

    if (block.type === "h1") {
      elements.push(
        <h2 key={block.index} className="mb-3 mt-8 text-2xl font-bold text-white first:mt-0">
          {renderInline(block.content)}
        </h2>,
      );
    } else if (block.type === "h2") {
      elements.push(
        <h3 key={block.index} className="mb-3 mt-8 border-b border-white/10 pb-2 text-xl font-bold text-white">
          {renderInline(block.content)}
        </h3>,
      );
    } else if (block.type === "h3") {
      elements.push(
        <h4 key={block.index} className="mb-2 mt-5 text-lg font-semibold text-accent-300">
          {renderInline(block.content)}
        </h4>,
      );
    } else if (block.type === "bold-line") {
      elements.push(
        <p key={block.index} className="mb-1 mt-4 font-semibold text-white">
          {renderInline(block.content)}
        </p>,
      );
    } else if (block.type === "paragraph") {
      elements.push(
        <p key={block.index} className="my-1.5 leading-relaxed text-white/80">
          {renderInline(block.content)}
        </p>,
      );
    }

    i++;
  }

  return <div className="space-y-0">{elements}</div>;
}
