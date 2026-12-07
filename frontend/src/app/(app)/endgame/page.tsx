"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { EndgameReport, GameFilters, MistakeOut } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import MoveBoard from "@/components/insight/MoveBoard";
import LowData, { LOW_DATA } from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import type { NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import { cplCost } from "@/lib/plain";
import { endgameHeadline, typeCards, TYPE_MIN_ADVANTAGE } from "@/lib/endgameHeadline";

const SLIPPED_SHOWN = 3;
const GRADE_TEXT = { good: "text-green-400", ok: "text-amber-400", needsWork: "text-red-400" } as const;

// First FEN field only: piece placement, ignoring side to move, castling, clocks.
function placement(fen: string): string {
  return fen.split(" ")[0];
}

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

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
    date: fmtDate(d, locale),
  };
}

export default function EndgamePage() {
  const t = useTranslations("endgame");
  const locale = useLocale();
  const tn = useTranslations("nextStep");
  const tp = useTranslations("plain");

  const [report, setReport] = useState<EndgameReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<GameFilters>({});
  const [showAll, setShowAll] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    api
      .getEndgameReport(filters)
      .then(setReport)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);

  if (loading) return <EndgameSkeleton />;
  if (!report || num(report.overall?.games_with_endgame) === 0)
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={Trophy} title={t("empty.title")} description={t("empty.description")} />
      </div>
    );

  const endgames = num(report.overall.games_with_endgame);
  const thin = endgames < LOW_DATA.patterns;

  // ---- headline ----
  const h = endgameHeadline(report.conversion);
  let answer: string;
  let action: NextStepProps;
  if (h.kind === "none") {
    answer = t("answer.none");
    action = { label: tn("syncMore"), href: "/games" };
  } else {
    answer = t("answer.rate", { won: h.won, total: h.total });
    action =
      h.tone === "good"
        ? { label: t("action.learn"), href: "/learn/improve-endgame" }
        : {
            label: tn("practisePhase", { phase: tn("phase.endgame") }),
            href: puzzlesHref({ phase: "endgame" }),
          };
  }

  // ---- slipped games ----
  const slipped = report.worst_games ?? [];
  const slippedShown = showAll ? slipped : slipped.slice(0, SLIPPED_SHOWN);
  const aheadAmount = (cp: number): string => {
    const cost = cplCost(cp);
    return tp(`amount.${cost === "small" ? "pawn" : cost}`);
  };

  // ---- by type ----
  const cards = typeCards(report.by_type);
  const typeName = (id: string) => t(`type.${id}`);
  // Sentence case for the card heading (a no-op for Hindi and Gujarati).
  const cardTitle = (id: string) => {
    const s = t("types.cardTitle", { type: typeName(id) });
    return s.charAt(0).toLocaleUpperCase() + s.slice(1);
  };
  const practiseHref = puzzlesHref({ phase: "endgame" });

  const numRow = (label: string, value: string) => (
    <>
      <dt className="text-white/50">{label}</dt>
      <dd>{value}</dd>
    </>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={tp("basedOn", { count: endgames })}
        action={<GameFilterBar filters={filters} onChange={setFilters} />}
      />

      <LowData
        have={endgames}
        need={LOW_DATA.patterns}
        unit="endgames"
        unlocks={t("unlocks")}
        action={{ label: tn("syncMore"), href: "/games" }}
      />

      <div className="space-y-8">
        <PageAnswer question={t("question")} answer={answer} tone={h.tone} action={action} />

        {/* Endgames you let slip */}
        <section className="space-y-3" data-testid="slipped-section">
          <div>
            <h2 className="text-lg font-semibold text-white">{t("slipped.title")}</h2>
            <p className="mt-0.5 text-sm text-white/60">{t("slipped.subtitle")}</p>
          </div>
          {slipped.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {slippedShown.map((g) => {
                  const color = g.player_color === "black" ? "black" : "white";
                  // The key-mistake card already draws the position; skip the start board when it is the same placement.
                  const sameStart =
                    !!g.fen && !!g.key_mistake && placement(g.key_mistake.fen_before) === placement(g.fen);
                  return (
                    <div
                      key={g.game_id}
                      className="surface-card space-y-3 rounded-2xl p-4"
                      data-testid="slipped-game"
                    >
                      {g.fen && !sameStart && (
                        <MoveBoard fen={g.fen} orientation={color} ariaLabel={t("slipped.aria")} />
                      )}
                      <p className="text-sm font-medium text-white/85">
                        {t("slipped.ahead", { amount: aheadAmount(num(g.entering_eval)) })}
                      </p>
                      {g.key_mistake && <MistakeCard mistake={toCardMistake(g.key_mistake, locale)} compact />}
                      {g.fen && (
                        <Link
                          href={`/learn/coach?fen=${encodeURIComponent(g.fen)}&color=${color}`}
                          className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
                        >
                          {t("playItOut")}
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
              {slipped.length > SLIPPED_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
                >
                  {showAll ? t("slipped.less") : t("slipped.more")}
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-white/55">{t("slipped.empty")}</p>
          )}
        </section>

        {/* By type */}
        {!thin && cards.length > 0 && (
          <section className="space-y-3" data-testid="types-section">
            <div>
              <h2 className="text-lg font-semibold text-white">{t("types.title")}</h2>
              <p className="mt-0.5 text-sm text-white/60">{t("types.subtitle")}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((c) => (
                <div
                  key={c.id}
                  className="surface-card flex flex-col gap-2 rounded-2xl p-4"
                  data-testid={`type-card-${c.id}`}
                >
                  <p className="text-base font-semibold text-white">
                    {cardTitle(c.id)}
                  </p>
                  {c.hadAdvantage >= TYPE_MIN_ADVANTAGE && c.grade ? (
                    <>
                      <p className="text-sm text-white/80">
                        {t("types.won", { converted: c.converted, had: c.hadAdvantage })}
                      </p>
                      <p className={`text-sm font-medium ${GRADE_TEXT[c.grade]}`}>
                        {t(`types.grade.${c.grade}`)}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-white/55">{t("types.notEnough")}</p>
                  )}
                  <Link
                    href={practiseHref}
                    className="mt-auto inline-flex min-h-11 items-center text-sm font-medium text-accent-300 underline-offset-4 hover:text-accent-200 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
                  >
                    {t("types.practise", { type: typeName(c.id) })}
                  </Link>
                </div>
              ))}
            </div>
            <ShowNumbers>
              <div className="space-y-3 text-sm text-white/75">
                {cards.map((c) => (
                  <div key={c.id}>
                    <p className="mb-1 font-medium text-white/80">
                      {cardTitle(c.id)}
                    </p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      {numRow(t("types.numGames"), c.games.toLocaleString(locale))}
                      {numRow(t("types.numAhead"), c.hadAdvantage.toLocaleString(locale))}
                      {numRow(t("types.numLoss"), String(c.avgCpl))}
                      {numRow(t("types.numBlunders"), c.blunders.toLocaleString(locale))}
                    </dl>
                  </div>
                ))}
              </div>
            </ShowNumbers>
          </section>
        )}
      </div>
    </div>
  );
}

function EndgameSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="skeleton mb-2 h-7 w-48" />
        <div className="skeleton h-4 w-80" />
      </div>
      <div className="skeleton h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="surface-card p-6">
            <div className="skeleton h-40 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
