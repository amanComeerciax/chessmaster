"use client";

import { useEffect, useState, useCallback, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Copy, Check, Minus, CircleSlash } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { DigestReport, DigestOpening, GameFilters, MistakeOut } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import MoveBoard from "@/components/insight/MoveBoard";
import AccuracyBadge from "@/components/insight/AccuracyBadge";
import LowData from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import NextStep, { type NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import { MOTIF_ID } from "@/lib/verdict";
import {
  digestHeadline,
  type DigestPart,
  type DigestHeadline,
  type TileState,
} from "@/lib/digestHeadline";

const OPENINGS_SHOWN = 5;
/** Fewer analyzed games than this and the digest says so, but still shows what it has. */
const ANALYZED_MIN = 3;
/** At or above this many big mistakes per game, the goal is puzzle practice. */
const BIG_MISTAKES_GOAL_MIN = 1;
const PERIODS = [7, 14, 30, 90];
const PHASES = ["opening", "middlegame", "endgame"];

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300";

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

function fmtIso(s: string, locale: string): string {
  return fmtDate(s, locale) ?? s;
}

const one = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export default function DigestPage() {
  const t = useTranslations("digest");
  const locale = useLocale();
  const tn = useTranslations("nextStep");
  const tm = useTranslations("motif");
  const tp = useTranslations("plain");

  const [report, setReport] = useState<DigestReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(7);
  const [filters, setFilters] = useState<GameFilters>({});
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [failed, setFailed] = useState(false);
  const reqId = useRef(0);

  const loadData = useCallback(() => {
    const id = ++reqId.current;
    setLoading(true);
    setFailed(false);
    api
      .getDigest({ days, ...filters })
      .then((r) => {
        if (id !== reqId.current) return;
        setReport(r);
      })
      .catch(() => {
        if (id !== reqId.current) return;
        setFailed(true);
      })
      .finally(() => {
        if (id === reqId.current) setLoading(false);
      });
  }, [days, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const week = days === 7;
  // Week wording for the 7-day default, period wording otherwise.
  const w = (key: string, values?: Record<string, string | number>) =>
    t(week ? key : `${key}Period`, values);

  const header = (subtitle?: string) => (
    <PageHeader
      title={w("title")}
      subtitle={subtitle}
      action={
        <div className="flex flex-wrap items-center gap-3">
          <PeriodSelector days={days} onChange={setDays} />
          <GameFilterBar filters={filters} onChange={setFilters} />
        </div>
      }
    />
  );

  if (loading) return <DigestSkeleton />;

  if (failed) {
    return (
      <div className="space-y-6">
        {header()}
        <div role="alert" className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-sm text-white/70">{t("loadError.message")}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-4 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
          >
            {t("loadError.retry")}
          </button>
        </div>
      </div>
    );
  }

  const total = num(report?.summary?.total_games);
  if (!report || total === 0) {
    return (
      <div className="space-y-6">
        {header()}
        <LowData
          have={0}
          need={ANALYZED_MIN}
          unit="analyzedGames"
          unlocks={w("unlocks")}
          action={{ label: tn("syncMore"), href: "/games" }}
        />
      </div>
    );
  }

  const s = report.summary;
  const a = report.accuracy;
  const imp = report.improvement;
  const refThan = t(week ? "ref.weekThan" : "ref.periodThan");
  const refIn = t(week ? "ref.weekIn" : "ref.periodIn");

  // ---- headline ----
  const h: DigestHeadline = digestHeadline(report);
  let answer: string;
  if (h.kind === "better" || h.kind === "worse") {
    const side = h.kind === "better" ? "good" : "bad";
    const words = h.parts.map((p) => t(`answer.${side}.${p}`));
    const parts = words.length === 2 ? t("answer.join", { a: words[0], b: words[1] }) : words[0];
    answer = w(`answer.${h.kind}`, { parts });
  } else {
    answer = w(`answer.${h.kind}`);
  }
  const headlineAction: NextStepProps | undefined =
    h.kind === "notEnough" ? { label: tn("analyzeMore"), href: "/games" } : undefined;

  // ---- tiles ----
  const hasPrev = imp?.has_comparison === true;
  const tileWords = (part: DigestPart, st: TileState, change: number | null | undefined): string => {
    if (st.direction === "none") {
      return part === "wins" || !hasPrev ? t("vsLast.words.none", { ref: refIn }) : t("vsLast.words.noCompare");
    }
    const c = num(change);
    const count =
      part === "bigMistakes" ? one(Math.abs(c)) : part === "accuracy" ? Math.max(1, Math.round(Math.abs(c))) : Math.abs(c);
    return t(`vsLast.words.${part}.${st.direction}`, { count, ref: refThan });
  };

  const bmpg = a.big_mistakes_per_game;
  const mistake = report.mistake;
  const best = report.best;

  // ---- goal ----
  let goal: NextStepProps;
  const phaseWord = (p: string) => tn(`phase.${p}`);
  if (mistake) {
    const motif = (mistake.tactical_motifs ?? []).find((m) => MOTIF_ID[m] && tm.has(`${MOTIF_ID[m]}.name`));
    const phase = PHASES.includes(mistake.game_phase) ? mistake.game_phase : null;
    const reason = w("goal.fromMistake");
    if (motif) {
      goal = { label: tn("practiseMotif", { motif: tm(`${MOTIF_ID[motif]}.name`) }), href: puzzlesHref({ motif }), reason };
    } else if (phase) {
      goal = { label: tn("practisePhase", { phase: phaseWord(phase) }), href: puzzlesHref({ phase }), reason };
    } else {
      goal = { label: tn("practise"), href: puzzlesHref(), reason };
    }
  } else if (bmpg !== null && bmpg >= BIG_MISTAKES_GOAL_MIN) {
    goal = { label: tn("practise"), href: puzzlesHref(), reason: t("goal.manyBigMistakes", { n: one(bmpg) }) };
  } else {
    goal = { label: t("goal.playMore"), href: "/games", reason: w("goal.moreGames") };
  }

  // ---- copy summary ----
  const openings = (report.openings ?? []).slice(0, OPENINGS_SHOWN);
  const accuracyText = a.accuracy === null ? tp("accuracy.notAnalyzed") : `${one(a.accuracy)}%`;
  const bmText = bmpg === null ? tp("accuracy.notAnalyzed") : one(bmpg);

  function summaryText(): string {
    const lines = [
      w("copy.title", { start: fmtIso(report!.period_start, locale), end: fmtIso(report!.period_end, locale) }),
      answer,
      t("copy.line", { label: t("vsLast.wins"), value: s.wins, delta: tileWords("wins", h.tiles.wins, imp?.wins_change) }),
      t("copy.line", {
        label: t("vsLast.accuracy"),
        value: accuracyText,
        delta: tileWords("accuracy", h.tiles.accuracy, imp?.accuracy_change),
      }),
      t("copy.line", {
        label: t("vsLast.bigMistakes"),
        value: bmText,
        delta: tileWords("bigMistakes", h.tiles.bigMistakes, imp?.big_mistakes_per_game_change),
      }),
    ];
    const top = openings[0];
    if (top) {
      lines.push(t("copy.opening", { name: top.name || t("openings.unknown"), games: t("openings.games", { count: num(top.games) }) }));
    }
    return lines.join("\n");
  }

  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(summaryText());
      ok = true;
    } catch {
      ok = false;
    }
    setCopyState(ok ? "copied" : "failed");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopyState("idle"), 2500);
  }

  // Accuracy and big-mistake rates from fewer analysed games than the LowData minimum mean nothing.
  const thinAnalysis = num(a.analyzed_games) < ANALYZED_MIN;

  const wld = (o: { wins: number; draws: number; losses: number }) =>
    t("openings.result", { wins: num(o.wins), draws: num(o.draws), losses: num(o.losses) });

  return (
    <div className="space-y-6">
      {header(t("subtitle", { start: fmtIso(report.period_start, locale), end: fmtIso(report.period_end, locale) }))}

      <LowData
        have={num(a.analyzed_games)}
        need={ANALYZED_MIN}
        unit="analyzedGames"
        unlocks={w("unlocks")}
        action={{ label: tn("analyzeMore"), href: "/games" }}
      />

      <div className="space-y-8">
        <PageAnswer question={w("question")} answer={answer} tone={h.tone} action={headlineAction} />

        {/* Week-over-week tiles */}
        <section className="space-y-3" data-testid="tiles-section">
          <h2 className="text-lg font-semibold text-white">{t(week ? "vsLast.titleWeek" : "vsLast.titlePeriod")}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Tile
              testId="tile-wins"
              label={t("vsLast.wins")}
              state={h.tiles.wins}
              words={tileWords("wins", h.tiles.wins, imp?.wins_change)}
              value={<span className="font-mono text-3xl font-bold text-white">{num(s.wins)}</span>}
              basis={tp("basedOn", { count: total })}
            />
            {!thinAnalysis && (
            <Tile
              testId="tile-accuracy"
              label={t("vsLast.accuracy")}
              state={h.tiles.accuracy}
              words={tileWords("accuracy", h.tiles.accuracy, imp?.accuracy_change)}
              value={<AccuracyBadge value={a.accuracy} source="chessint" size="lg" basedOn={a.accuracy === null ? undefined : num(a.accuracy_games)} />}
            />
            )}
            {!thinAnalysis && (
            <Tile
              testId="tile-bigmistakes"
              label={t("vsLast.bigMistakes")}
              state={h.tiles.bigMistakes}
              words={tileWords("bigMistakes", h.tiles.bigMistakes, imp?.big_mistakes_per_game_change)}
              value={
                bmpg === null ? (
                  <span className="text-sm text-white/55">{tp("accuracy.notAnalyzed")}</span>
                ) : (
                  <span className="font-mono text-3xl font-bold text-white">{one(bmpg)}</span>
                )
              }
              basis={bmpg === null ? undefined : tp("basedOn", { count: num(a.analyzed_games) })}
            />
            )}
          </div>
        </section>

        {/* Best moment / moment to learn from */}
        {(best || mistake) && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {best && <BestMoment move={best} week={week} />}
            {mistake && (
              <section className="space-y-3" data-testid="learn-section">
                <div>
                  <h2 className="text-lg font-semibold text-white">{t("learnMoment.title")}</h2>
                  <p className="mt-0.5 text-sm text-white/60">{w("learnMoment.subtitle")}</p>
                </div>
                <MistakeCard mistake={toCardMistake(mistake, locale)} defaultMode="try" />
              </section>
            )}
          </div>
        )}

        {/* Openings */}
        {openings.length > 0 && (
          <section className="space-y-3" data-testid="openings-section">
            <h2 className="text-lg font-semibold text-white">{w("openings.title")}</h2>
            <ul className="surface-card divide-y divide-white/5 rounded-2xl">
              {openings.map((o, i) => (
                <OpeningRow key={`${o.eco}-${i}`} o={o} result={wld(o)} />
              ))}
            </ul>
          </section>
        )}

        {/* Goal */}
        <section className="space-y-3" data-testid="goal-section">
          <h2 className="text-lg font-semibold text-white">{w("goal.title")}</h2>
          <div className="surface-card rounded-2xl p-5">
            <NextStep {...goal} />
          </div>
        </section>

        {/* Numbers on request */}
        <section data-testid="numbers-section">
          <ShowNumbers>
            <div className="space-y-4 text-sm text-white/75">
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                <dt className="text-white/50">{w("numbers.games")}</dt>
                <dd>{total}</dd>
                <dt className="text-white/50">{t("numbers.blunders")}</dt>
                <dd>{num(a.blunders)}</dd>
                <dt className="text-white/50">{t("numbers.mistakes")}</dt>
                <dd>{num(a.mistakes)}</dd>
                <dt className="text-white/50">{t("numbers.missedTactics")}</dt>
                <dd>{num(a.missed_tactics)}</dd>
                {num(s.rating_change) !== 0 && (
                  <>
                    <dt className="text-white/50">{t("numbers.rating")}</dt>
                    <dd>
                      {num(s.rating_start)} → {num(s.rating_end)} ({num(s.rating_change) > 0 ? "+" : ""}
                      {num(s.rating_change)})
                    </dd>
                  </>
                )}
              </dl>
              <ul className="space-y-1">
                {(report.highlights ?? []).map((hl, i) => {
                  const key =
                    hl.type === "best_win" ? "bestWin" : hl.type === "upset" ? "upset" : hl.type === "longest_game" ? "longestGame" : null;
                  if (!key || !hl.game_id) return null;
                  return (
                    <li key={`${hl.type}-${i}`}>
                      <Link
                        href={`/games/${hl.game_id}`}
                        className={`inline-flex min-h-11 items-center font-medium text-accent-300 underline-offset-4 hover:text-accent-200 hover:underline ${FOCUS}`}
                      >
                        {t(`numbers.${key}`)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </ShowNumbers>
        </section>

        {/* Copy summary */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={copy}
            className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 ${FOCUS}`}
          >
            {copyState === "copied" ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {t("copySummary")}
          </button>
          <span role="status" aria-live="polite" className="text-sm text-white/65">
            {copyState === "copied" ? t("copied") : copyState === "failed" ? t("copyFailed") : ""}
          </span>
        </div>
      </div>
    </div>
  );
}

function Tile({
  testId,
  label,
  value,
  basis,
  state,
  words,
}: {
  testId: string;
  label: string;
  value: ReactNode;
  basis?: string;
  state: TileState;
  words: string;
}) {
  const t = useTranslations("digest");
  const Icon =
    state.direction === "up" ? ArrowUp : state.direction === "down" ? ArrowDown : state.direction === "flat" ? Minus : CircleSlash;
  const color = state.good === true ? "text-green-400" : state.good === false ? "text-red-300" : "text-white/65";
  return (
    <div className="surface-card flex flex-col gap-2 rounded-2xl p-4" data-testid={testId} data-direction={state.direction}>
      <p className="text-xs font-semibold uppercase tracking-wider text-white/55">{label}</p>
      <div>{value}</div>
      {basis && <p className="text-xs text-white/55">{basis}</p>}
      <p className={`mt-1 flex items-start gap-1.5 text-sm font-medium ${color}`}>
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {words}
          {state.good !== null && (
            <span className="ml-1.5 rounded-md bg-white/10 px-1.5 py-0.5 text-xs">
              {state.good ? t("vsLast.better") : t("vsLast.worse")}
            </span>
          )}
        </span>
      </p>
    </div>
  );
}

function BestMoment({ move, week }: { move: MistakeOut; week: boolean }) {
  const t = useTranslations("digest");
  const locale = useLocale();
  const tc = useTranslations("mistakeCard");
  const from = (move.move_uci ?? "").slice(0, 2);
  const to = (move.move_uci ?? "").slice(2, 4);
  const d = move.played_at ? new Date(move.played_at) : null;
  const date = fmtDate(d, locale) ?? null;
  const san = move.move_san || move.move_uci;
  return (
    <section className="space-y-3" data-testid="best-section">
      <div>
        <h2 className="text-lg font-semibold text-white">{t("bestMoment.title")}</h2>
        <p className="mt-0.5 text-sm text-white/60">{t(week ? "bestMoment.subtitle" : "bestMoment.subtitlePeriod")}</p>
      </div>
      <div className="surface-card space-y-3 rounded-2xl p-4">
        <MoveBoard
          fen={move.fen_before}
          orientation={move.player_color === "black" ? "black" : "white"}
          arrows={from && to ? [{ from, to, tone: "good" }] : []}
          highlights={to ? [{ square: to, tone: "good" }] : []}
          size="md"
          legend={false}
          ariaLabel={t("bestMoment.aria", { move: san })}
        />
        <p className="text-base font-semibold text-white">
          {t(move.classification === "brilliant" ? "bestMoment.brilliant" : "bestMoment.great", { move: san })}
        </p>
        {(move.opponent || date) && (
          <p className="text-sm text-white/60">
            {[move.opponent ? tc("meta.opponent", { opponent: move.opponent }) : null, date].filter(Boolean).join(" · ")}
          </p>
        )}
        <Link
          href={`/games/${move.game_id}`}
          className={`inline-flex min-h-11 items-center text-sm font-medium text-accent-300 underline-offset-4 hover:text-accent-200 hover:underline ${FOCUS}`}
        >
          {tc("seeInGame")}
        </Link>
      </div>
    </section>
  );
}

function OpeningRow({ o, result }: { o: DigestOpening; result: string }) {
  const t = useTranslations("digest");
  const w = num(o.wins);
  const d = num(o.draws);
  const l = num(o.losses);
  const sum = Math.max(1, w + d + l);
  const name = o.name || t("openings.unknown");
  return (
    <li className="space-y-2 px-4 py-3.5 sm:px-5" data-testid="opening-row">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="min-w-0 text-sm font-medium text-white/90">{name}</p>
        <p className="text-xs text-white/55">{t("openings.games", { count: num(o.games) })}</p>
      </div>
      <div
        role="img"
        aria-label={t("openings.aria", { name, result })}
        className="flex h-2.5 overflow-hidden rounded-full bg-ink-700"
      >
        <div className="bg-green-500" style={{ width: `${(w / sum) * 100}%` }} />
        <div className="bg-yellow-500" style={{ width: `${(d / sum) * 100}%` }} />
        <div className="bg-red-500" style={{ width: `${(l / sum) * 100}%` }} />
      </div>
      <p className="text-xs text-white/65">{result}</p>
    </li>
  );
}

function PeriodSelector({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  const t = useTranslations("digest");
  return (
    <select
      value={days}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label={t("period")}
      className="min-h-11 rounded-lg border border-white/10 bg-ink-800 px-3 py-2 text-sm text-white/80 transition-colors hover:border-white/20 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500/30"
    >
      {PERIODS.map((d) => (
        <option key={d} value={d}>
          {t("periodOption", { days: d })}
        </option>
      ))}
    </select>
  );
}

function DigestSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="skeleton h-8 w-48 rounded-md" />
          <div className="skeleton mt-2 h-4 w-72 rounded" />
        </div>
        <div className="skeleton h-9 w-72 rounded-lg" />
      </div>
      <div className="skeleton h-28 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="surface-card p-5">
            <div className="skeleton h-3 w-20 rounded" />
            <div className="skeleton mt-3 h-8 w-12 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}
