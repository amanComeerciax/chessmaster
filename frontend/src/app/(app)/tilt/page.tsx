"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { TiltReport, GameFilters, MistakeOut, SessionSummary, SessionGame, LossBucket } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import LowData, { LOW_DATA } from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import type { NextStepProps } from "@/components/insight/NextStep";
import { tiltHeadline } from "@/lib/tiltHeadline";

const SESSIONS_SHOWN = 5;
/** A bar built from fewer games than this is drawn muted. */
const BUCKET_MIN_GAMES = 5;
const BUCKET_KEY = { "0": "zero", "1": "one", "2": "two", "3+": "three" } as const;
const BAR_AREA_PX = 120;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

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

type Outcome = "win" | "loss" | "draw";
function outcome(result: string): Outcome {
  const r = (result ?? "").toLowerCase();
  if (r === "win" || r === "won") return "win";
  if (r === "loss" || r === "lost") return "loss";
  return "draw";
}

const DOT_STYLE: Record<Outcome, string> = {
  win: "bg-green-500/20 border-green-400 text-green-300",
  loss: "bg-red-500/20 border-red-400 text-red-300",
  draw: "bg-yellow-500/20 border-yellow-400 text-yellow-300",
};

/** Sessions with losses, most losses first, then the biggest rating fall. */
function roughestSessions(sessions: SessionSummary[] | null | undefined): SessionSummary[] {
  return (sessions ?? [])
    .filter((s) => num(s.losses) > 0)
    .sort((a, b) => num(b.losses) - num(a.losses) || num(a.rating_change) - num(b.rating_change))
    .slice(0, SESSIONS_SHOWN);
}

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300";

export default function TiltPage() {
  const t = useTranslations("tilt");
  const tn = useTranslations("nextStep");

  const [report, setReport] = useState<TiltReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<GameFilters>({});

  const loadData = useCallback(() => {
    setLoading(true);
    api
      .getTiltReport(filters)
      .then(setReport)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);

  if (loading) return <TiltSkeleton />;
  if (!report)
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={Flame} title={t("empty.title")} description={t("empty.description")} />
      </div>
    );

  const buckets: LossBucket[] = report.by_losses ?? [];
  const analyzed = buckets.reduce((sum, b) => sum + num(b.games), 0);
  const sessions = roughestSessions(report.sessions);
  const worstSession = sessions.find((s) => s.worst_move);

  // ---- headline ----
  const h = tiltHeadline(report);
  let answer: string;
  if (h.kind === "stop") answer = t("answer.stopAfter", { n: h.stopAfter, times: h.times });
  else if (h.kind === "noEffect") answer = t("answer.noEffect");
  else answer = t("answer.notEnough");
  const action: NextStepProps | undefined = worstSession?.worst_move
    ? { label: tn("reviewGame"), href: `/games/${worstSession.worst_move.game_id}` }
    : h.kind === "notEnough"
      ? { label: tn("analyzeMore"), href: "/games" }
      : undefined;

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} action={<GameFilterBar filters={filters} onChange={setFilters} />} />

      <LowData
        have={analyzed}
        need={LOW_DATA.patterns}
        unit="analyzedGames"
        unlocks={t("unlocks")}
        action={{ label: tn("analyzeMore"), href: "/games" }}
      />

      <div className="space-y-8">
        <PageAnswer question={t("question")} answer={answer} tone={h.tone} action={action} />

        {analyzed >= LOW_DATA.patterns && <LossChart buckets={buckets} stopAfter={h.kind === "stop" ? h.stopAfter : null} />}

        {/* Roughest sessions */}
        <section className="space-y-3" data-testid="sessions-section">
          <div>
            <h2 className="text-lg font-semibold text-white">{t("sessions.title")}</h2>
            <p className="mt-0.5 text-sm text-white/60">{t("sessions.subtitle")}</p>
          </div>
          {sessions.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {sessions.map((s, i) => (
                <SessionCard key={`${s.date}-${i}`} session={s} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-white/55">{t("sessions.empty")}</p>
          )}
        </section>

        <Streaks report={report} />
      </div>
    </div>
  );
}

function LossChart({ buckets, stopAfter }: { buckets: LossBucket[]; stopAfter: number | null }) {
  const t = useTranslations("tilt");
  const max = Math.max(1, ...buckets.map((b) => num(b.per_game)));
  return (
    <section className="surface-card rounded-2xl p-5" data-testid="loss-chart">
      <h2 className="text-lg font-semibold text-white">{t("chart.title")}</h2>
      <p className="mt-0.5 text-sm text-white/60">{t("chart.subtitle")}</p>
      <ul className="mt-5 grid grid-cols-4 gap-2 sm:gap-4">
        {buckets.map((b, i) => {
          const key = BUCKET_KEY[b.losses_before] ?? "zero";
          const label = t(`chart.after.${key}`);
          const value = (Math.round(num(b.per_game) * 10) / 10).toFixed(1);
          const few = num(b.games) < BUCKET_MIN_GAMES;
          const stop = stopAfter !== null && i === stopAfter;
          const height = Math.max(4, Math.round((num(b.per_game) / max) * BAR_AREA_PX));
          const color = few ? "bg-white/20" : stop ? "bg-red-400" : "bg-accent-400";
          return (
            <li
              key={b.losses_before}
              data-testid={`bucket-${key}`}
              data-stop={stop ? "true" : undefined}
              data-few={few ? "true" : undefined}
              className="flex min-w-0 flex-col items-center text-center"
            >
              <span className="text-sm font-semibold text-white">{t("chart.perGame", { value })}</span>
              <div className="mt-2 flex items-end" style={{ height: BAR_AREA_PX }} aria-hidden="true">
                <div
                  className={`w-9 rounded-t-md sm:w-14 ${color} ${stop ? "ring-2 ring-red-300" : ""}`}
                  style={{ height }}
                />
              </div>
              <span className="mt-2 text-xs font-medium text-white/80">{label}</span>
              <span className="text-xs text-white/55">{t("chart.games", { count: num(b.games) })}</span>
              {stop && <span className="mt-1 text-xs font-semibold text-red-300">{t("chart.stopHere")}</span>}
              {few && <span className="mt-1 text-xs text-white/55">{t("chart.few")}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SessionCard({ session }: { session: SessionSummary }) {
  const t = useTranslations("tilt");
  const locale = useLocale();
  const [picked, setPicked] = useState<SessionGame | null>(null);
  const [showWorst, setShowWorst] = useState(false);

  const change = num(session.rating_change);
  const date = new Date(session.date);
  const dateText = fmtDate(date, locale) ?? "";
  const worst = session.worst_move ?? null;

  return (
    <div className="surface-card space-y-3 rounded-2xl p-4" data-testid="session-card">
      <div>
        <p className="text-sm font-semibold text-white">{dateText}</p>
        <p className="text-sm text-white/75">
          {t("session.summary", {
            wins: num(session.wins),
            losses: num(session.losses),
            draws: Math.max(0, num(session.game_count) - num(session.wins) - num(session.losses)),
          })}
        </p>
        <p className="text-sm text-white/60">
          {t("session.rating", { dir: change > 0 ? "up" : change < 0 ? "down" : "same", n: Math.abs(change) })}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {session.games.map((g) => {
          const o = outcome(g.result);
          const result = t(`game.result.${o}`);
          const mistakes = num(g.big_mistakes);
          const active = picked?.game_number === g.game_number;
          return (
            <button
              key={g.game_number}
              type="button"
              aria-label={t("game.aria", { n: g.game_number, result, mistakes })}
              aria-pressed={active}
              onClick={() => setPicked(active ? null : g)}
              className={`inline-flex h-11 min-w-11 items-center justify-center rounded-full border-2 px-2 text-sm font-bold ${DOT_STYLE[o]} ${
                active ? "ring-2 ring-white" : ""
              } ${FOCUS}`}
            >
              {t(`game.letter.${o}`)}
            </button>
          );
        })}
      </div>

      {picked && (
        <div className="rounded-xl bg-white/5 p-3 text-sm text-white/85" data-testid="game-detail">
          <p>
            {t("game.detail", {
              n: picked.game_number,
              result: t(`game.result.${outcome(picked.result)}`),
              mistakes: num(picked.big_mistakes),
            })}
          </p>
          {picked.game_id && (
            <Link
              href={`/games/${picked.game_id}`}
              className={`mt-1 inline-flex min-h-11 items-center font-medium text-accent-300 underline-offset-4 hover:text-accent-200 hover:underline ${FOCUS}`}
            >
              {t("game.open")}
            </Link>
          )}
        </div>
      )}

      {worst && (
        <div className="space-y-3">
          <button
            type="button"
            aria-expanded={showWorst}
            onClick={() => setShowWorst((v) => !v)}
            className={`inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 ${FOCUS}`}
          >
            {showWorst ? t("session.hideWorst") : t("session.showWorst")}
          </button>
          {showWorst && <MistakeCard mistake={toCardMistake(worst, locale)} compact />}
        </div>
      )}
    </div>
  );
}

function Streaks({ report }: { report: TiltReport }) {
  const t = useTranslations("tilt");
  const locale = useLocale();
  const s = report.streaks;
  const byStreak = Object.entries(report.blunder_by_losing_streak ?? {});
  const drops = report.rating_drops ?? [];
  return (
    <section className="space-y-3" data-testid="streaks-section">
      <h2 className="text-lg font-semibold text-white">{t("streaks.title")}</h2>
      <ul className="space-y-1 text-sm text-white/80">
        <li>{t("streaks.longestLoss", { count: num(s?.max_loss_streak) })}</li>
        <li>{t("streaks.longestWin", { count: num(s?.max_win_streak) })}</li>
      </ul>
      <ShowNumbers>
        <div className="space-y-4 text-sm text-white/75">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt className="text-white/50">{t("streaks.avgWin")}</dt>
            <dd>{num(s?.avg_win_streak)}</dd>
            <dt className="text-white/50">{t("streaks.avgLoss")}</dt>
            <dd>{num(s?.avg_loss_streak)}</dd>
          </dl>
          {byStreak.length > 0 && (
            <div>
              <p className="mb-1 font-medium text-white/80">{t("streaks.share")}</p>
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                {byStreak.map(([k, d]) => (
                  <div key={k} className="contents">
                    <dt className="text-white/50">
                      {t("streaks.afterStreak", { n: parseInt(k, 10) || 0 })}
                      {k.endsWith("+") ? "+" : ""}
                    </dt>
                    <dd>{num(d.blunder_rate)}%</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {drops.length > 0 && (
            <div>
              <p className="mb-1 font-medium text-white/80">{t("streaks.drops")}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <tbody>
                    {drops.map((d, i) => (
                      <tr key={i} className="border-t border-white/10">
                        <td className="py-1 pr-3">{fmtDate(d.date, locale) ?? ""}</td>
                        <td className="py-1 pr-3">
                          {t("streaks.dropRow", { games: num(d.games_in_session), losses: num(d.losses) })}
                        </td>
                        <td className="py-1 pr-3">-{num(d.rating_drop)}</td>
                        <td className="py-1">{t("streaks.dropRange", { peak: num(d.peak_rating), low: num(d.low_rating) })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </ShowNumbers>
    </section>
  );
}

function TiltSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="skeleton h-7 w-48" />
      <div className="skeleton h-28 w-full rounded-2xl" />
      <div className="surface-card p-6">
        <div className="skeleton h-40 w-full" />
      </div>
    </div>
  );
}
