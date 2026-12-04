"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { PeerComparisonReport, PeerBlock, PeerRow, GameFilters } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import LowData from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import NextStep, { type NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import { peerHeadline } from "@/lib/peerHeadline";

/** Analyzed games needed before the comparison is more than a hint. */
const MIN_ANALYZED = 5;
const PHASES = ["opening", "middlegame", "endgame"] as const;
type Phase = (typeof PHASES)[number];
const isPhase = (p: unknown): p is Phase => PHASES.includes(p as Phase);

const VERDICT_WORD: Record<PeerRow["verdict"], "ahead" | "same" | "behind" | "needed"> = {
  ahead: "ahead",
  same: "same",
  behind: "behind",
  not_enough: "needed",
};

const VERDICT_TEXT: Record<PeerRow["verdict"], string> = {
  ahead: "text-green-400",
  same: "text-accent-300",
  behind: "text-yellow-400",
  not_enough: "text-white/55",
};

export default function PeerComparisonPage() {
  const t = useTranslations("peerComparison");
  const tn = useTranslations("nextStep");
  const trp = useTranslations("ratingPredictor");
  const tc = useTranslations("timeManagement");

  const [report, setReport] = useState<PeerComparisonReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState<GameFilters>({});
  const reqId = useRef(0);

  const loadData = useCallback(() => {
    const id = ++reqId.current;
    setLoading(true);
    setFailed(false);
    api
      .getPeerComparison(filters)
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

  const header = (
    <PageHeader
      title={t("title")}
      subtitle={t("subtitle")}
      action={<GameFilterBar filters={filters} onChange={setFilters} />}
    />
  );

  if (loading) return <PeerSkeleton />;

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

  const peer: PeerBlock | null = report?.peer ?? null;
  const headline = peerHeadline(peer);
  const syncAction: NextStepProps = { label: tn("syncMore"), href: "/games" };

  const poolName = (pool: { platform: string; time_class: string } | null | undefined): string => {
    if (!pool) return "";
    const platform = trp.has(`pool.platform.${pool.platform}`)
      ? trp(`pool.platform.${pool.platform}`)
      : pool.platform;
    const timeClass = tc.has(`byControl.class.${pool.time_class}`)
      ? tc(`byControl.class.${pool.time_class}`)
      : pool.time_class;
    return trp("pool.label", { platform, timeClass });
  };

  const label = (key: string): string => (t.has(`metric.${key}`) ? t(`metric.${key}`) : key);

  if (!peer) {
    return (
      <div className="space-y-6">
        {header}
        <PageAnswer
          question={t("question")}
          answer={t(`answer.${headline.key}`)}
          tone={headline.tone}
        />
        <LowData have={0} need={MIN_ANALYZED} unit="analyzedGames" unlocks={t("unlocks")} action={syncAction} />
      </div>
    );
  }

  const range = peer.band_high === null ? `${peer.band_low}+` : `${peer.band_low}–${peer.band_high}`;
  const pool = poolName(report?.pool);
  const edgeKey = headline.params.edge;
  const gapKey = headline.params.gap;
  const answer = t(`answer.${headline.key}`, {
    range,
    pool,
    edge: edgeKey && t.has(`answer.edge.${edgeKey}`) ? t(`answer.edge.${edgeKey}`) : "",
    gap: gapKey && t.has(`answer.gap.${gapKey}`) ? t(`answer.gap.${gapKey}`) : "",
  });

  const known = (keys: string[]) => keys.filter((k) => t.has(`metric.${k}`));
  const edges = known(peer.edge);
  const gaps = known(peer.gap);

  const gapAction = (key: string): NextStepProps => {
    if (isPhase(key)) {
      return {
        label: tn("practisePhase", { phase: tn(`phase.${key}`) }),
        href: puzzlesHref({ phase: key }),
        variant: "inline",
      };
    }
    if (key === "win_rate") return { label: t("next.games"), href: "/games", variant: "inline" };
    return { label: tn("practise"), href: puzzlesHref(), variant: "inline" };
  };

  const fmt = (row: PeerRow, value: number | null): string => {
    if (value === null) return t("needed");
    if (isPhase(row.key)) return t("numbers.pawns", { value: (value / 100).toFixed(2) });
    return t("numbers.percent", { value });
  };

  return (
    <div className="space-y-6">
      {header}

      <PageAnswer question={t("question")} answer={answer} tone={headline.tone} />

      <p className="text-sm text-white/70" data-testid="source">
        {t("source")}
      </p>

      {peer.analyzed_games < MIN_ANALYZED && (
        <LowData
          have={peer.analyzed_games}
          need={MIN_ANALYZED}
          unit="analyzedGames"
          unlocks={t("unlocks")}
          action={syncAction}
        />
      )}

      <section className="space-y-3" data-testid="peer-rows">
        {peer.rows.map((row) => {
          const word = t(VERDICT_WORD[row.verdict]);
          const name = label(row.key);
          const aria =
            row.verdict === "not_enough"
              ? t("row.ariaNone", { label: name, verdict: word })
              : t("row.aria", { label: name, verdict: word, range });
          const pos = row.score === null ? null : Math.round(((row.score + 1) / 2) * 100);
          return (
            <div key={row.key} data-testid={`row-${row.key}`} className="surface-card rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-white">{name}</p>
                <p className={`text-sm font-bold ${VERDICT_TEXT[row.verdict]}`}>{word}</p>
              </div>
              <div role="img" aria-label={aria} className="mt-3">
                <div className="relative h-2 rounded-full bg-white/10" aria-hidden="true">
                  <div className="absolute inset-y-[-4px] left-1/2 w-px bg-white/45" />
                  {pos !== null && (
                    <div
                      data-testid={`marker-${row.key}`}
                      data-pos={pos}
                      className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink-950 bg-accent-300"
                      style={{ left: `${pos}%` }}
                    />
                  )}
                </div>
                <div className="relative mt-2 h-4 text-[11px] text-white/50" aria-hidden="true">
                  <span className="absolute left-1/2 -translate-x-1/2">{t("typical")}</span>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {(edges.length > 0 || gaps.length > 0) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {edges.length > 0 && (
            <section data-testid="edge-list" className="surface-card rounded-2xl p-5">
              <h2 className="text-base font-semibold text-white">{t("edge.title")}</h2>
              <ul className="mt-3 space-y-2">
                {edges.map((k) => (
                  <li key={k} className="text-sm text-white/80">
                    <span className="font-medium text-white">{label(k)}</span>
                    <span className="text-white/60"> {"–"} {t("ahead")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {gaps.length > 0 && (
            <section data-testid="gap-list" className="surface-card rounded-2xl p-5">
              <h2 className="text-base font-semibold text-white">{t("gap.title")}</h2>
              <ul className="mt-3 space-y-3">
                {gaps.map((k) => (
                  <li key={k} className="text-sm text-white/80">
                    <span className="font-medium text-white">{label(k)}</span>
                    <span className="text-white/60"> {"–"} {t("behind")}</span>
                    <div>
                      <NextStep {...gapAction(k)} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <ShowNumbers>
        <div className="surface-card space-y-4 rounded-2xl p-5" data-testid="numbers">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {peer.rows.map((row) => (
              <div key={row.key}>
                <dt className="text-white/60">{label(row.key)}</dt>
                <dd className="font-mono text-white">
                  {row.your_value === null
                    ? t("needed")
                    : t("numbers.line", {
                        you: fmt(row, row.your_value),
                        peer: fmt(row, row.peer_value),
                      })}
                </dd>
              </div>
            ))}
            <div>
              <dt className="text-white/60">{t("numbers.games")}</dt>
              <dd className="font-mono text-white">{peer.games}</dd>
            </div>
            <div>
              <dt className="text-white/60">{t("numbers.analyzed")}</dt>
              <dd className="font-mono text-white">{peer.analyzed_games}</dd>
            </div>
            <div>
              <dt className="text-white/60">{t("numbers.rating")}</dt>
              <dd className="font-mono text-white">{peer.rating}</dd>
            </div>
            <div>
              <dt className="text-white/60">{t("numbers.range")}</dt>
              <dd className="font-mono text-white">{range}</dd>
            </div>
          </dl>
          <p className="text-xs text-white/55">{t("numbers.note")}</p>
        </div>
      </ShowNumbers>
    </div>
  );
}

function PeerSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="skeleton h-8 w-56 rounded-md" />
          <div className="skeleton mt-2 h-4 w-80 max-w-full rounded" />
        </div>
        <div className="skeleton h-9 w-64 rounded-lg" />
      </div>
      <div className="surface-card p-5">
        <div className="skeleton h-5 w-48 rounded" />
        <div className="skeleton mt-4 h-24 w-full rounded-lg" />
      </div>
    </div>
  );
}
