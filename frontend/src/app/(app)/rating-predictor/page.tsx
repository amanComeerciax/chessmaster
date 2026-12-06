"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from "recharts";
import { Minus, CircleSlash, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { RatingOutlook, RatingPredictionReport, GameFilters, PhaseTrend } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import LowData from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import type { NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import { ratingHeadline } from "@/lib/ratingHeadline";

/** Games needed in one pool before the forecast is attempted. */
const MIN_GAMES = 20;
const PHASES = ["opening", "middlegame", "endgame"] as const;
type Phase = (typeof PHASES)[number];

const tooltipStyle = {
  backgroundColor: "#101c27",
  border: "1px solid #263a49",
  borderRadius: "8px",
  color: "#eaf0f3",
};

const TREND_STYLE: Record<string, { icon: LucideIcon; text: string }> = {
  improving: { icon: TrendingUp, text: "text-green-400" },
  steady: { icon: Minus, text: "text-accent-300" },
  slipping: { icon: TrendingDown, text: "text-yellow-400" },
  not_enough: { icon: CircleSlash, text: "text-white/55" },
};

const isPhase = (p: unknown): p is Phase => PHASES.includes(p as Phase);
const ts = (iso: string) => new Date(iso).getTime();

interface ChartRow {
  ts: number;
  rating?: number;
  projected?: number;
  band?: [number, number];
}

function chartRows(o: RatingOutlook): ChartRow[] {
  const rows: ChartRow[] = o.history.map((h) => ({ ts: ts(h.date), rating: h.rating }));
  for (const p of o.projection) {
    rows.push({ ts: ts(p.date), projected: p.rating, band: [p.low, p.high] });
  }
  return rows.filter((r) => Number.isFinite(r.ts)).sort((a, b) => a.ts - b.ts);
}

export default function RatingPredictorPage() {
  const t = useTranslations("ratingPredictor");
  const tn = useTranslations("nextStep");
  const tp = useTranslations("plain");
  const tc = useTranslations("timeManagement");
  const locale = useLocale();

  const [report, setReport] = useState<RatingPredictionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<GameFilters>({});
  const reqId = useRef(0);

  const loadData = useCallback(() => {
    const id = ++reqId.current;
    setLoading(true);
    setFailed(false);
    api
      .getRatingPrediction(filters)
      .then((r) => {
        if (id === reqId.current) setReport(r);
      })
      .catch(() => {
        if (id === reqId.current) setFailed(true);
      })
      .finally(() => {
        if (id === reqId.current) setLoading(false);
      });
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);

  const monthYear = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }),
    [locale],
  );
  const shortDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit", timeZone: "UTC" }),
    [locale],
  );
  const dayMonth = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }),
    [locale],
  );
  const fmtMonth = (iso: string | null | undefined): string => {
    if (!iso) return "";
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : monthYear.format(d);
  };

  const header = (
    <PageHeader
      title={t("title")}
      subtitle={t("subtitle")}
      action={<GameFilterBar filters={filters} onChange={setFilters} />}
    />
  );

  if (loading) return <PredictorSkeleton />;

  if (failed) {
    return (
      <div className="space-y-6">
        {header}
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

  const outlook = report?.outlook ?? null;
  const headline = ratingHeadline(outlook);
  const syncAction: NextStepProps = { label: tn("syncMore"), href: "/games" };

  const poolName = (pool: { platform: string; time_class: string } | null): string => {
    if (!pool) return "";
    const platform = t.has(`pool.platform.${pool.platform}`)
      ? t(`pool.platform.${pool.platform}`)
      : pool.platform;
    const timeClass = tc.has(`byControl.class.${pool.time_class}`)
      ? tc(`byControl.class.${pool.time_class}`)
      : pool.time_class;
    return t("pool.label", { platform, timeClass });
  };

  if (!outlook || !report) {
    return (
      <div className="space-y-6">
        {header}
        <PageAnswer
          question={t("question")}
          answer={t("answer.noGames")}
          tone={headline.tone}
          action={syncAction}
        />
        <LowData have={0} need={MIN_GAMES} unit="games" unlocks={t("unlocks")} />
      </div>
    );
  }

  // ---- headline + range ----
  const pool = poolName(headline.params.pool);
  const p = headline.params;
  const answer = t(`answer.${headline.key}`, {
    pool,
    target: p.target ?? "",
    date: fmtMonth(p.projectedDate),
  });

  let range: string | null = null;
  if (headline.kind === "onTrack" && p.dateEarly) {
    const early = fmtMonth(p.dateEarly);
    if (!p.dateLate) range = t("range.open", { early });
    else if (fmtMonth(p.dateLate) !== early) {
      range = t("range.between", { early, late: fmtMonth(p.dateLate) });
    }
  }

  const hasForecast = !outlook.stale && outlook.verdict !== "not_enough";
  const months = Math.max(1, Math.round(outlook.days / 30));

  // ---- next step ----
  const stuck = isPhase(report.stuck_phase) ? report.stuck_phase : null;
  let action: NextStepProps;
  if (stuck) {
    action = {
      label: tn("practisePhase", { phase: tn(`phase.${stuck}`) }),
      href: puzzlesHref({ phase: stuck }),
      reason: t("next.reasonStuck", { phase: tn(`phase.${stuck}`) }),
    };
  } else if (!hasForecast) {
    action = { ...syncAction, reason: t("next.reasonSync") };
  } else {
    action = { label: tn("practise"), href: puzzlesHref(), reason: t("next.reasonGeneral") };
  }

  const phaseTrends = report.phase_trends ?? [];
  const trendFor = (ph: Phase): PhaseTrend["trend"] =>
    phaseTrends.find((x) => x.phase === ph)?.trend ?? "not_enough";

  // ---- chart ----
  const rows = chartRows(outlook);
  const showChart = outlook.history.length >= 2;
  // Three "not enough" cards add nothing while the forecast itself is withheld.
  const hidePhases = !hasForecast && PHASES.every((ph) => trendFor(ph) === "not_enough");
  const withProjection = hasForecast && outlook.projection.length > 0;
  const last = outlook.projection[outlook.projection.length - 1];
  const chartSummary = withProjection && last
    ? t("chart.summary", {
        pool,
        current: outlook.current_rating,
        middle: last.rating,
        low: last.low,
        high: last.high,
      })
    : t("chart.summaryHistory", { pool, current: outlook.current_rating });
  const minTs = rows.length ? rows[0].ts : 0;
  const maxTs = rows.length ? rows[rows.length - 1].ts : 0;
  const ticks = rows.length > 1 ? [0, 1, 2, 3].map((i) => minTs + ((maxTs - minTs) * i) / 3) : undefined;
  const tickFmt = maxTs - minTs < 150 * 86_400_000 ? dayMonth : shortDate;
  const target = headline.kind === "onTrack" ? p.target : undefined;

  const history = outlook.history.map((h) => h.rating);
  const winRate = outlook.recent_win_rate;
  const monthly = outlook.monthly.slice().reverse();
  const signed = (n: number) => `${n >= 0 ? "+" : ""}${n}`;

  return (
    <div className="space-y-6">
      {header}

      <PageAnswer
        question={t("question")}
        answer={answer}
        tone={headline.tone}
        action={action}
      />

      <div className="space-y-1 text-sm text-white/65">
        {range && <p data-testid="range">{range}</p>}
        {hasForecast && (
          <p data-testid="caveat">
            {t("caveat", { games: outlook.games, months })}
          </p>
        )}
        <p className="text-xs text-white/50">{t("filterNote")}</p>
      </div>

      {!outlook.stale && outlook.verdict === "not_enough" && (
        <LowData
          have={outlook.games}
          need={MIN_GAMES}
          unit="games"
          unlocks={t("unlocks")}
        />
      )}

      {showChart && (
        <section className="surface-card rounded-2xl p-5 sm:p-6" data-testid="rating-chart">
          <h2 className="text-base font-semibold text-white">{t("chart.title")}</h2>
          <p className="mt-1 text-sm text-white/70">{chartSummary}</p>
          <div className="mt-4" role="img" aria-label={chartSummary}>
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#263a49" />
                <XAxis
                  dataKey="ts"
                  type="number"
                  scale="time"
                  domain={["dataMin", "dataMax"]}
                  ticks={ticks}
                  tickFormatter={(v: number) => tickFmt.format(new Date(v))}
                  stroke="#90a2b1"
                  fontSize={11}
                />
                <YAxis
                  width={40}
                  stroke="#90a2b1"
                  fontSize={11}
                  domain={[
                    (m: number) => Math.floor((m - 20) / 10) * 10,
                    (m: number) => Math.ceil((m + 20) / 10) * 10,
                  ]}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(v) => monthYear.format(new Date(Number(v)))}
                  formatter={(value) =>
                    Array.isArray(value) ? `${value[0]} - ${value[1]}` : String(value ?? "")
                  }
                />
                {withProjection && (
                  <Area
                    dataKey="band"
                    name={t("chart.series.range")}
                    stroke="none"
                    fill="#a78368"
                    fillOpacity={0.22}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                <Line
                  dataKey="rating"
                  name={t("chart.series.rating")}
                  type="monotone"
                  stroke="#eaf0f3"
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                  isAnimationActive={false}
                />
                {withProjection && (
                  <Line
                    dataKey="projected"
                    name={t("chart.series.projected")}
                    type="monotone"
                    stroke="#a78368"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                )}
                {target !== undefined && (
                  <ReferenceLine
                    y={target}
                    stroke="#22c55e"
                    strokeDasharray="2 4"
                    ifOverflow="extendDomain"
                    label={{
                      value: t("chart.milestone", { rating: target }),
                      fill: "#22c55e",
                      fontSize: 11,
                      position: "insideTopLeft",
                    }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-3 text-xs text-white/60">
            {t("chart.legendHistory")}
            {withProjection ? ` ${t("chart.legendProjection")}` : ""}
          </p>
        </section>
      )}

      {hidePhases ? null : (
      <section data-testid="phase-section" className="space-y-3">
        <h2 className="text-base font-semibold text-white">{t("trend.title")}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PHASES.map((ph) => {
            const trend = trendFor(ph);
            const style = TREND_STYLE[trend] ?? TREND_STYLE.not_enough;
            const Icon = style.icon;
            const k = trend === "not_enough" ? "notEnough" : trend;
            return (
              <div
                key={ph}
                data-testid={`phase-${ph}`}
                className="surface-card rounded-2xl p-4"
              >
                <p className="text-sm font-semibold text-white">{tp(`phase.${ph}`)}</p>
                <p className={`mt-2 flex items-center gap-2 text-base font-bold ${style.text}`}>
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t(`trend.${k}`)}
                </p>
                <p className="mt-1 text-xs text-white/60">{t(`trend.${k}Body`)}</p>
              </div>
            );
          })}
        </div>
      </section>
      )}

      <ShowNumbers>
        <div className="surface-card space-y-4 rounded-2xl p-5" data-testid="numbers">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {outlook.rate_per_month !== null && (
              <div>
                <dt className="text-white/60">{t("numbers.rate")}</dt>
                <dd className="font-mono text-white">
                  {t("numbers.rateValue", { rate: signed(outlook.rate_per_month) })}
                </dd>
                {outlook.rate_low !== null && outlook.rate_high !== null && (
                  <dd className="text-xs text-white/55">
                    {t("numbers.rateRange", { low: outlook.rate_low, high: outlook.rate_high })}
                  </dd>
                )}
              </div>
            )}
            {history.length > 0 && (
              <>
                <div>
                  <dt className="text-white/60">{t("numbers.peak")}</dt>
                  <dd className="font-mono text-white">{Math.max(...history)}</dd>
                </div>
                <div>
                  <dt className="text-white/60">{t("numbers.lowest")}</dt>
                  <dd className="font-mono text-white">{Math.min(...history)}</dd>
                </div>
              </>
            )}
            {winRate !== null && (
              <div>
                <dt className="text-white/60">{t("numbers.winRate")}</dt>
                <dd className="font-mono text-white">{winRate}%</dd>
              </div>
            )}
            <div>
              <dt className="text-white/60">{t("numbers.games")}</dt>
              <dd className="font-mono text-white">{outlook.games}</dd>
            </div>
          </dl>

          <div>
            <h3 className="text-sm font-semibold text-white">{t("monthly.title")}</h3>
            {monthly.length < 2 ? (
              <p className="mt-1 text-sm text-white/60">{t("monthly.needed")}</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs text-white/60">
                      {(["month", "games", "won", "lost", "drawn", "winRate", "avgRating", "change"] as const).map(
                        (c) => (
                          <th key={c} scope="col" className={`px-3 py-2 font-medium ${c === "month" ? "text-left" : "text-center"}`}>
                            {t(`monthly.${c}`)}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {monthly.map((m) => (
                      <tr key={m.month} className="border-b border-white/5">
                        <td className="px-3 py-2 font-medium text-white">{fmtMonth(m.month)}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/70">{m.games}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/70">{m.wins}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/70">{m.losses}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/70">{m.draws}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/80">{m.win_rate}%</td>
                        <td className="px-3 py-2 text-center font-mono text-white/80">{m.avg_rating}</td>
                        <td className="px-3 py-2 text-center font-mono text-white/80">{signed(m.rating_change)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </ShowNumbers>
    </div>
  );
}

function PredictorSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div>
        <div className="skeleton" style={{ height: 32, width: 200, borderRadius: 6 }} />
        <div className="skeleton mt-2" style={{ height: 16, width: 380, maxWidth: "100%", borderRadius: 4 }} />
      </div>
      <div className="surface-card p-5">
        <div className="skeleton" style={{ height: 20, width: 260, maxWidth: "100%", borderRadius: 4 }} />
        <div className="skeleton mt-4" style={{ height: 260, width: "100%", borderRadius: 8 }} />
      </div>
    </div>
  );
}
