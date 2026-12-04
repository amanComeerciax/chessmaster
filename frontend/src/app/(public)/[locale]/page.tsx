"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { Crown, ArrowRight, Puzzle, History, NotebookText } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { OverviewStats, FocusOut, MistakeOut } from "@/lib/types";
import RatingChart from "@/components/RatingChart";
import AccuracyBadge from "@/components/insight/AccuracyBadge";
import InsightCard from "@/components/insight/InsightCard";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import LowData, { LOW_DATA } from "@/components/insight/LowData";
import type { NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import { MOTIF_ID } from "@/lib/verdict";
import { weaknessHeadline } from "@/lib/weaknessHeadline";
import { monthRatingChange } from "@/lib/ratingChange";
import Landing from "@/components/Landing";

export default function Home() {
  const { user } = useAuth();

  // Signed-out visitors get the public marketing landing; signed-in users get
  // their dashboard. AuthGuard has already resolved auth before we render.
  if (!user) {
    return <Landing />;
  }
  return <Dashboard />;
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

function Dashboard() {
  const t = useTranslations("dashboard");
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [focus, setFocus] = useState<FocusOut | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);
  useDataRefresh(loadData);

  // Two requests in parallel; each section degrades on its own if one fails.
  async function loadData() {
    const [overview, focusRes] = await Promise.allSettled([api.getOverview(), api.getFocus()]);
    if (overview.status === "fulfilled") setStats(overview.value);
    setFocus(focusRes.status === "fulfilled" ? focusRes.value : null);
    setLoading(false);
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!stats || stats.total_games === 0) {
    return <EmptyState />;
  }

  const winRate = ((stats.wins / stats.total_games) * 100).toFixed(1);
  const month = monthRatingChange(stats.rating_history);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-3xl font-bold mb-1">{t("greeting")}</h2>
        <p className="text-gray-400 text-sm">{t("subtitle")}</p>
      </div>

      {focus && <TodaysFocus focus={focus} />}
      {focus?.mistake && <MistakeOfWeek mistake={focus.mistake} windowDays={focus.mistake_window_days} />}

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
        <StatCard label={t("totalGames")} value={stats.total_games} />
        <StatCard label={t("winRate")} value={`${winRate}%`} color="text-green-400" />
        <div className="surface-card p-5">
          <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium">
            {t("avgAccuracy")}
          </p>
          <div className="mt-2">
            <AccuracyBadge
              value={stats.avg_accuracy}
              source={stats.avg_accuracy === null ? null : "chessint"}
              basedOn={stats.accuracy_games}
              size="lg"
            />
          </div>
        </div>
        <RatingTile month={month} />
      </div>

      {stats.rating_history.length > 0 && (
        <div className="surface-card p-6 animate-fade-in-up">
          <h3 className="text-xl font-semibold mb-4">{t("ratingOverTime")}</h3>
          <RatingChart data={stats.rating_history} />
        </div>
      )}

      <Shortcuts focus={focus} />

      {stats.rating_estimates.length > 0 && (
        <details className="surface-card rounded-2xl p-5 group" data-testid="fide-details">
          <summary className="cursor-pointer min-h-11 flex items-center text-sm font-medium text-accent-300 hover:text-accent-200 list-none">
            {t("fide.show")}
          </summary>
          <div className="mt-3">
            <h3 className="text-xl font-semibold mb-1">{t("estFideTitle")}</h3>
            <p className="text-gray-500 text-xs mb-4">{t("estFideSubtitle")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stats.rating_estimates.map((est) => (
                <div
                  key={`${est.platform}-${est.time_class}`}
                  className="bg-[#101c27] rounded-lg p-4"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-gray-400 text-xs font-medium">
                      {est.platform === "chesscom" ? "Chess.com" : "Lichess"}
                    </span>
                    <span className="text-gray-600 text-xs capitalize">{est.time_class}</span>
                  </div>
                  <div className="text-white font-mono text-sm">{est.current_rating}</div>
                  <div className="text-yellow-400 font-bold text-lg">~{est.fide_estimate} FIDE</div>
                </div>
              ))}
            </div>
          </div>
        </details>
      )}
    </div>
  );
}

/** Today's focus: the one biggest leak (same selector as the weaknesses page) and one action. */
function TodaysFocus({ focus }: { focus: FocusOut }) {
  const t = useTranslations("dashboard");
  const tw = useTranslations("weaknesses");
  const tn = useTranslations("nextStep");
  const tm = useTranslations("motif");

  const motifName = (raw: string) => {
    const id = MOTIF_ID[raw];
    return id && tm.has(`${id}.name`) ? tm(`${id}.name`) : raw.replace(/_/g, " ");
  };
  const phaseWord = (p: string) => tn(`phase.${p}`);
  const colorWord = (c: string) => tw(`colors.${c}`);

  const h = weaknessHeadline(focus.weakness);
  let answer: string;
  let action: NextStepProps | undefined;
  switch (h.kind) {
    case "phase":
      answer = tw("answer.phase", { phase: phaseWord(h.phase) });
      action = { label: tn("practisePhase", { phase: phaseWord(h.phase) }), href: puzzlesHref({ phase: h.phase }), variant: "inline" };
      break;
    case "motif":
      answer = tw("answer.motif", { motif: motifName(h.motif), count: h.count });
      action = { label: tn("practiseMotif", { motif: motifName(h.motif) }), href: puzzlesHref({ motif: h.motif }), variant: "inline" };
      break;
    case "clock":
      answer = h.times === null ? tw("answer.clockOnly") : tw("answer.clock", { times: h.times });
      action = { label: tw("action.clock"), href: "/time-management", variant: "inline" };
      break;
    case "color": {
      const better = h.worse === "white" ? "black" : "white";
      answer = tw("answer.color", { worse: colorWord(h.worse), better: colorWord(better) });
      action = { label: tw("action.color"), href: "/openings", variant: "inline" };
      break;
    }
    case "endgame":
      answer = tw("answer.endgame", { rate: h.rate });
      action = { label: tw("action.endgame"), href: "/endgame", variant: "inline" };
      break;
    default:
      answer = t("focus.none");
      action = { label: tn("practise"), href: puzzlesHref(), variant: "inline" };
  }

  return (
    <section className="space-y-3" data-testid="todays-focus">
      <h2 className="text-lg font-semibold text-white">{t("focus.title")}</h2>
      <LowData
        have={focus.games_analyzed}
        need={LOW_DATA.patterns}
        unit="analyzedGames"
        unlocks={t("focus.unlocks")}
        action={{ label: tn("analyzeMore"), href: "/games" }}
      >
        <InsightCard tone={h.tone} headline={answer} basedOn={focus.games_analyzed} action={action} />
      </LowData>
    </section>
  );
}

function MistakeOfWeek({ mistake, windowDays }: { mistake: MistakeOut; windowDays: 7 | 30 | null }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  return (
    <section className="space-y-3" data-testid="mistake-of-week">
      <div>
        <h2 className="text-lg font-semibold text-white">
          {windowDays === 30 ? t("mistakeOfMonth") : t("mistakeOfWeek")}
        </h2>
        <p className="text-sm text-white/55">
          {windowDays === 30 ? t("mistakeCaption.month") : t("mistakeCaption.week")}
        </p>
      </div>
      <MistakeCard mistake={toCardMistake(mistake, locale)} />
    </section>
  );
}

function RatingTile({ month }: { month: ReturnType<typeof monthRatingChange> }) {
  const t = useTranslations("dashboard");
  const delta = month?.delta ?? 0;
  const color = !month || delta === 0 ? "text-white" : delta > 0 ? "text-green-400" : "text-red-400";
  const text = month
    ? t("ratingThisMonth", { delta: delta > 0 ? `+${delta}` : `${delta}` })
    : t("ratingNoGames");
  return (
    <div className="surface-card p-5 card-hover">
      <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium">
        {t("ratingChange")}
      </p>
      <p className={`text-xl leading-tight font-bold font-mono mt-3 ${month ? color : "text-white/60"}`}>
        {text}
      </p>
      {month && (
        <p className="mt-1 text-xs text-gray-500">
          {month.platform === "chesscom" ? "Chess.com" : "Lichess"} <span className="capitalize">{month.timeClass}</span>
        </p>
      )}
    </div>
  );
}

function Shortcuts({ focus }: { focus: FocusOut | null }) {
  const t = useTranslations("dashboard");
  const tiles = [
    {
      key: "puzzles",
      href: "/puzzles",
      icon: Puzzle,
      title: t("shortcuts.puzzles"),
      hint: focus ? t("shortcuts.puzzlesDue", { count: focus.puzzles_due }) : t("shortcuts.puzzlesNone"),
    },
    ...(focus?.latest_game_id
      ? [
          {
            key: "lastGame",
            href: `/games/${focus.latest_game_id}`,
            icon: History,
            title: t("shortcuts.lastGame"),
            hint: t("shortcuts.lastGameHint"),
          },
        ]
      : []),
    {
      key: "coach",
      href: "/report",
      icon: NotebookText,
      title: t("shortcuts.coach"),
      hint: t("shortcuts.coachHint"),
    },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" data-testid="shortcuts">
      {tiles.map(({ key, href, icon: Icon, title, hint }) => (
        <Link
          key={key}
          href={href}
          data-testid={`shortcut-${key}`}
          className="surface-card card-hover flex min-h-11 items-start gap-3 rounded-2xl p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
        >
          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-300" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold text-white">{title}</span>
            <span className="mt-0.5 block text-sm text-white/60">{hint}</span>
          </span>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/40" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

/*
 * Empty State (blueprint 7: 3 elements — illustration, explanation, primary action)
 * Headline: "Your games live here" style, not error language
 * ONE button action
 */
function EmptyState() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex flex-col items-center justify-center h-[70vh] gap-6 animate-fade-in-up">
      {/* Element 1: Illustration/Icon — contextual, warm */}
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-accent-500/10 border border-accent-500/25 accent-glow">
        <Crown className="w-9 h-9 text-accent-300" strokeWidth={1.5} />
      </span>

      {/* Element 2: Explanation — headline + subline, helpful not apologetic */}
      <div className="text-center space-y-3">
        <h2 className="font-display text-3xl font-semibold">{t("emptyTitle")}</h2>
        <p className="text-gray-400 text-center max-w-md leading-relaxed">
          {t("emptyBody")}
        </p>
      </div>

      {/* Element 3: Primary action — flow indicator */}
      <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent-500 opacity-60" />
          {t("stepSync")}
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-gray-700" />
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent-500 opacity-80" />
          {t("stepAnalyze")}
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-gray-700" />
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent-500" />
          {t("stepImprove")}
        </span>
      </div>
    </div>
  );
}

/*
 * Skeleton loading: shapes match the real sections.
 */
function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      <div>
        <div className="skeleton" style={{ height: 32, width: 200, borderRadius: 6 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: 240, borderRadius: 4 }} />
      </div>

      {/* Focus card */}
      <div className="space-y-3">
        <div className="skeleton" style={{ height: 22, width: 140, borderRadius: 4 }} />
        <div className="skeleton" style={{ height: 112, width: "100%", borderRadius: 16 }} />
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="surface-card p-5">
            <div className="skeleton" style={{ height: 14, width: 96, borderRadius: 4 }} />
            <div className="skeleton mt-3" style={{ height: 32, width: 80, borderRadius: 6 }} />
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="surface-card p-6">
        <div className="skeleton" style={{ height: 20, width: 140, borderRadius: 4 }} />
        <div className="skeleton mt-4" style={{ height: 256, width: "100%", borderRadius: 8 }} />
      </div>
    </div>
  );
}

/* KPI card: metric name + value */
function StatCard({
  label,
  value,
  color = "text-white",
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="surface-card p-5 card-hover">
      <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium">
        {label}
      </p>
      <p className={`text-[1.7rem] leading-none font-bold font-mono mt-3 ${color}`}>
        {value}
      </p>
    </div>
  );
}
