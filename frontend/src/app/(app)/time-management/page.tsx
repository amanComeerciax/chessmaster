"use client";

import { useEffect, useState, useCallback } from "react";
import { Timer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { TimeManagementProfile, GameFilters, MistakeOut } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import LowData, { LOW_DATA } from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import type { NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref, dominantPhase } from "@/lib/nextStep";
import { cplGrade } from "@/lib/plain";
import { clockHeadline, clockZones, fmtClock } from "@/lib/clockHeadline";
import {
  LineChart,
  Line,
  ComposedChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ResponsiveContainer,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "#101c27",
  border: "1px solid #263a49",
  borderRadius: "8px",
  color: "#eaf0f3",
};

const RUSHED_SHOWN = 6;
const SAVE_SHOWN = 3;
/** The "usual pace" band is the median of the per-move series, +/- this share. */
const PACE_BAND = 0.25;
/** Share of moves played in time trouble (%) that makes a time control "often"/"usually" short of time. */
const PRESSURE_MID_PCT = 10;
const PRESSURE_HIGH_PCT = 20;

const GRADE_TEXT: Record<string, string> = {
  excellent: "text-green-400",
  good: "text-green-400",
  ok: "text-white/80",
  shaky: "text-amber-400",
  costly: "text-red-400",
};
const PRESSURE_TEXT = { low: "text-green-400", mid: "text-amber-400", high: "text-red-400" } as const;

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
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

export default function TimeManagementPage() {
  const t = useTranslations("timeManagement");
  const locale = useLocale();
  const tn = useTranslations("nextStep");
  const tp = useTranslations("plain");

  const [data, setData] = useState<TimeManagementProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<GameFilters>({});
  const [showAllRushed, setShowAllRushed] = useState(false);

  const loadData = useCallback(() => {
    setLoading(true);
    api
      .getTimeManagement(filters)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);

  if (loading) return <TimeSkeleton />;
  if (!data || data.games_with_clock_data === 0)
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={Timer} title={t("empty.title")} description={t("empty.description")} />
      </div>
    );

  const clockGames = num(data.games_with_clock_data);
  const thin = clockGames < LOW_DATA.patterns;
  const rushed = data.rushed_mistakes ?? [];
  const slow = data.overthink_mistakes ?? [];

  // ---- headline ----
  const h = clockHeadline(data);
  let answer: string;
  let action: NextStepProps | undefined;
  switch (h.kind) {
    case "rush":
      answer = t("answer.rush", { rushed: h.rushed, total: h.total });
      {
        const phase = dominantPhase(rushed);
        action = phase
          ? { label: tn("practisePhase", { phase: tn(`phase.${phase}`) }), href: puzzlesHref({ phase }) }
          : { label: tn("practise"), href: puzzlesHref() };
      }
      break;
    case "runOut":
      answer =
        h.spareN === null
          ? t("answer.runOutOnly", { everyN: h.everyN })
          : t("answer.runOut", { everyN: h.everyN, spareN: h.spareN });
      action =
        slow.length > 0
          ? { label: t("action.save"), href: "#time-save" }
          : { label: t("action.zones"), href: "#clock-zones" };
      break;
    case "burnEarly":
      answer = t("answer.burnEarly", { seconds: h.seconds });
      action = { label: t("action.burnEarly"), href: "/openings" };
      break;
    default:
      answer = t("answer.fine");
      action = { label: t("action.fine"), href: "/weaknesses" };
  }

  // ---- rushed ----
  const rushedShown = showAllRushed ? rushed : rushed.slice(0, RUSHED_SHOWN);
  const rushedContext = (m: MistakeOut): string => {
    const played = t("rushed.played", { seconds: Math.round(num(m.time_spent)) });
    return m.time_remaining == null
      ? played
      : t("rushed.contextLeft", { played, left: fmtClock(m.time_remaining) });
  };

  // ---- zones ----
  const zones = clockZones(data.time_trouble_stats);
  const stats = data.time_trouble_stats ?? {};
  const zoneTiles = [
    { id: "plenty" as const, z: zones.plenty, tone: "text-green-400", avgCpl: avgCplOf([stats.normal, stats.comfortable]) },
    { id: "low" as const, z: zones.low, tone: "text-amber-400", avgCpl: avgCplOf([stats.low]) },
    { id: "critical" as const, z: zones.critical, tone: "text-red-400", avgCpl: avgCplOf([stats.critical]) },
  ].filter((r) => r.z.moves > 0);

  // ---- pace ----
  const series = data.time_vs_move_number ?? [];
  const mid = median(series.map((p) => num(p.avg_time)));
  const bandLow = mid * (1 - PACE_BAND);
  const bandHigh = mid * (1 + PACE_BAND);
  const phaseSeconds = Object.entries(data.time_per_move_by_phase ?? {});

  // ---- save ----
  const savedSeconds = slow.reduce((s, m) => s + num(m.time_spent), 0);
  const saveMinutes = Math.floor(savedSeconds / 60);
  const saveBody =
    saveMinutes >= 1
      ? t("save.bodyMinutes", { minutes: saveMinutes })
      : t("save.bodySeconds", { seconds: Math.max(15, Math.floor(savedSeconds / 5) * 5) });

  // ---- by control ----
  const classes = data.time_class_breakdown ?? [];
  const className = (c: string) =>
    t.has(`byControl.class.${c}`) ? t(`byControl.class.${c}`) : c.charAt(0).toUpperCase() + c.slice(1);
  const pressureOf = (pct: number) =>
    pct > PRESSURE_HIGH_PCT ? "high" : pct > PRESSURE_MID_PCT ? "mid" : "low";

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
        subtitle={tp("basedOn", { count: clockGames })}
        action={<GameFilterBar filters={filters} onChange={setFilters} />}
      />

      <LowData
        have={clockGames}
        need={LOW_DATA.patterns}
        unit="gamesWithClock"
        unlocks={t("unlocks")}
        action={{ label: tn("syncMore"), href: "/games" }}
      />

      <div className="space-y-8">
        {!thin && (
          <PageAnswer question={t("question")} answer={answer} tone={h.tone} action={action} />
        )}

        {/* Moves you rushed */}
        <section className="space-y-3" data-testid="rushed-section">
          <div>
            <h2 className="text-lg font-semibold text-white">{t("rushed.title")}</h2>
            <p className="mt-0.5 text-sm text-white/60">{t("rushed.subtitle")}</p>
          </div>
          {rushed.length > 0 ? (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {rushedShown.map((m) => (
                  <MistakeCard
                    key={`${m.game_id}-${m.move_number}-${m.move_uci}`}
                    mistake={toCardMistake(m, locale)}
                    context={rushedContext(m)}
                    compact
                  />
                ))}
              </div>
              {rushed.length > RUSHED_SHOWN && (
                <button
                  type="button"
                  onClick={() => setShowAllRushed((v) => !v)}
                  className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
                >
                  {showAllRushed ? t("rushed.less") : t("rushed.more")}
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-white/55">{t("rushed.empty")}</p>
          )}
        </section>

        {/* When the clock is low */}
        {!thin && zoneTiles.length > 0 && (
          <section id="clock-zones" className="scroll-mt-20 space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-white">{t("zones.title")}</h2>
              <p className="mt-0.5 text-sm text-white/60">{t("zones.subtitle")}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {zoneTiles.map(({ id, z, tone }) => (
                <div key={id} className="surface-card rounded-2xl p-4" data-testid={`zone-tile-${id}`}>
                  <p className="text-sm text-white/65">{t(`zones.${id}`)}</p>
                  <p className="text-xs text-white/45">{t(`zones.${id}Hint`)}</p>
                  <p className={`mt-2 text-lg font-bold ${z.everyN === null ? "text-green-400" : tone}`}>
                    {z.everyN === null ? t("zones.none") : t("zones.rate", { n: z.everyN })}
                  </p>
                </div>
              ))}
            </div>
            <ShowNumbers>
              <div className="space-y-3 text-sm text-white/75">
                {zoneTiles.map(({ id, z, avgCpl }) => (
                  <div key={id}>
                    <p className="mb-1 font-medium text-white/80">{t(`zones.${id}`)}</p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      {numRow(t("zones.numMoves"), z.moves.toLocaleString(locale))}
                      {numRow(t("zones.numMistakes"), z.mistakes.toLocaleString(locale))}
                      {numRow(t("zones.numLoss"), String(avgCpl))}
                    </dl>
                  </div>
                ))}
              </div>
            </ShowNumbers>
          </section>
        )}

        {/* Where your time goes */}
        {!thin && series.length > 0 && (
          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-white">{t("pace.title")}</h2>
              <p className="mt-0.5 text-sm text-white/60">{t("pace.subtitle")}</p>
            </div>
            <div className="surface-card rounded-2xl p-3 sm:p-4">
              <div className="h-56" data-testid="pace-chart">
                <ResponsiveContainer width="100%" height={224}>
                  <LineChart data={series} margin={{ top: 8, right: 8, bottom: 16, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#263a49" />
                    <XAxis
                      dataKey="move"
                      stroke="#90a2b1"
                      fontSize={11}
                      label={{ value: t("pace.axisMove"), position: "insideBottom", offset: -8, style: { fill: "#90a2b1", fontSize: 11 } }}
                    />
                    <YAxis stroke="#90a2b1" fontSize={11} width={32} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [`${value}`, t("pace.axisSeconds")]}
                      labelFormatter={(l) => `${t("pace.axisMove")} ${l}`}
                    />
                    {/* Usual pace: median of the series +/- 25%. */}
                    <ReferenceArea y1={bandLow} y2={bandHigh} fill="#a78368" fillOpacity={0.18} stroke="none" />
                    <Line type="monotone" dataKey="avg_time" stroke="#a78368" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 flex items-center gap-2 text-xs text-white/55">
                <span className="inline-block h-2.5 w-4 rounded-sm bg-accent-500/30" aria-hidden="true" />
                {t("pace.typical")}
              </p>
            </div>
            <ShowNumbers>
              <div className="space-y-4">
                <div>
                  <h3 className="mb-2 text-sm font-medium text-white/70">{t("pace.chartTitle")}</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height={224}>
                      <ComposedChart data={series} margin={{ top: 8, right: 0, bottom: 16, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#263a49" />
                        <XAxis dataKey="move" stroke="#90a2b1" fontSize={11} />
                        <YAxis yAxisId="time" stroke="#90a2b1" fontSize={11} width={32} />
                        <YAxis yAxisId="cpl" orientation="right" stroke="#90a2b1" fontSize={11} width={32} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Area yAxisId="cpl" type="monotone" dataKey="avg_cpl" fill="#ef444420" stroke="#ef4444" strokeWidth={1} name={t("pace.lost")} />
                        <Line yAxisId="time" type="monotone" dataKey="avg_time" stroke="#a78368" strokeWidth={2} dot={false} name={t("pace.yours")} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                {phaseSeconds.length > 0 && (
                  <div>
                    <h3 className="mb-1 text-sm font-medium text-white/70">{t("pace.perPhase")}</h3>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-white/75">
                      {phaseSeconds.map(([ph, secs]) =>
                        numRow(tp.has(`phase.${ph}`) ? tp(`phase.${ph}`) : ph, `${secs}s`),
                      )}
                    </dl>
                  </div>
                )}
              </div>
            </ShowNumbers>
          </section>
        )}

        {/* Time you could save */}
        {slow.length > 0 && (
          <section id="time-save" className="scroll-mt-20 space-y-3" data-testid="save-section">
            <div>
              <h2 className="text-lg font-semibold text-white">{t("save.title")}</h2>
              <p className="mt-0.5 text-sm text-white/60">{saveBody}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {slow.slice(0, SAVE_SHOWN).map((m) => (
                <MistakeCard
                  key={`${m.game_id}-${m.move_number}-${m.move_uci}`}
                  mistake={toCardMistake(m, locale)}
                  headline={t("save.headline")}
                  context={t("save.took", { seconds: Math.round(num(m.time_spent)) })}
                  compact
                />
              ))}
            </div>
          </section>
        )}

        {/* By time control */}
        {!thin && classes.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-white">{t("byControl.title")}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((c) => {
                const pressure = pressureOf(num(c.time_trouble_pct));
                const grade = cplGrade(num(c.avg_cpl));
                return (
                  <div key={c.time_class} className="surface-card rounded-2xl p-4" data-testid={`control-card-${c.time_class}`}>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-base font-semibold text-white">{className(c.time_class)}</p>
                      <p className="text-xs text-white/50">{t("byControl.games", { count: num(c.games) })}</p>
                    </div>
                    <p className={`mt-2 text-sm font-medium ${PRESSURE_TEXT[pressure]}`}>
                      {t(`byControl.pressure.${pressure}`)}
                    </p>
                    <p className={`mt-1 text-sm ${GRADE_TEXT[grade]}`}>
                      {t("byControl.quality", { grade: tp(`grade.${grade}`) })}
                    </p>
                  </div>
                );
              })}
            </div>
            <ShowNumbers>
              <div className="space-y-3 text-sm text-white/75">
                {classes.map((c) => (
                  <div key={c.time_class}>
                    <p className="mb-1 font-medium text-white/80">{className(c.time_class)}</p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                      {numRow(t("byControl.numMoves"), num(c.moves_analyzed).toLocaleString(locale))}
                      {numRow(t("byControl.numLoss"), String(num(c.avg_cpl)))}
                      {numRow(t("byControl.numTrouble"), `${num(c.time_trouble_pct)}%`)}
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

function avgCplOf(zs: ({ moves: number; avg_cpl: number } | undefined)[]): number {
  let moves = 0;
  let weighted = 0;
  for (const z of zs) {
    moves += num(z?.moves);
    weighted += num(z?.moves) * num(z?.avg_cpl);
  }
  return moves > 0 ? Math.round((weighted / moves) * 10) / 10 : 0;
}

function TimeSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="skeleton mb-2 h-7 w-56" />
        <div className="skeleton h-4 w-72" />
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
