"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { BookOpen } from "lucide-react";
import { Chess } from "chess.js";
import { useLocale, useTranslations } from "next-intl";
import { fmtDate } from "@/lib/format-date";
import { api } from "@/lib/api";
import { useDataRefresh } from "@/lib/useDataRefresh";
import type { OpeningNode, GameFilters, MistakeOut } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MistakeCard, { type MistakeCardMistake } from "@/components/insight/MistakeCard";
import MoveBoard from "@/components/insight/MoveBoard";
import LowData, { LOW_DATA } from "@/components/insight/LowData";
import ShowNumbers from "@/components/insight/ShowNumbers";
import type { NextStepProps } from "@/components/insight/NextStep";
import { puzzlesHref } from "@/lib/nextStep";
import {
  MIN_GAMES,
  openingHeadline,
  openingScore,
  openingVerdict,
} from "@/lib/openingHeadline";

type Colour = "white" | "black";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const VERDICT_STYLE = {
  keep: "border-green-400/40 bg-green-500/10 text-green-300",
  work: "border-red-400/40 bg-red-500/10 text-red-300",
  few: "border-white/20 bg-white/5 text-white/65",
} as const;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const rowColour = (o: OpeningNode): Colour => (o.color === "black" ? "black" : "white");
const rowKey = (o: OpeningNode) => `${o.eco}-${rowColour(o)}`;

/** Position after the sample moves; the start position if any move fails. */
function positionFen(moves: string[] | undefined): string {
  const chess = new Chess();
  try {
    for (const san of moves ?? []) chess.move(san);
  } catch {
    return START_FEN;
  }
  return chess.fen();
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

export default function OpeningsPage() {
  const t = useTranslations("openings");
  const locale = useLocale();
  const tn = useTranslations("nextStep");
  const tp = useTranslations("plain");

  const [openings, setOpenings] = useState<OpeningNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<GameFilters>({});
  const [tab, setTab] = useState<Colour | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const loadData = useCallback(() => {
    setLoading(true);
    api
      .getOpenings(filters)
      .then(setOpenings)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);
  useDataRefresh(loadData);

  const gamesBy = useMemo(() => {
    const g = { white: 0, black: 0 };
    for (const o of openings) g[rowColour(o)] += num(o.games);
    return g;
  }, [openings]);

  if (loading) return <OpeningsSkeleton />;

  const total = gamesBy.white + gamesBy.black;
  if (openings.length === 0)
    return (
      <div className="space-y-6">
        <PageHeader title={t("title")} />
        <EmptyState icon={BookOpen} title={t("empty.title")} description={t("empty.description")} />
      </div>
    );

  const active: Colour = tab ?? (gamesBy.black > gamesBy.white ? "black" : "white");
  const rows = openings
    .filter((o) => rowColour(o) === active)
    .sort((a, b) => num(b.games) - num(a.games));

  // ---- headline ----
  const h = openingHeadline(rows);
  const practise: NextStepProps = {
    label: tn("practisePhase", { phase: tn("phase.opening") }),
    href: puzzlesHref({ phase: "opening" }),
  };
  let answer: string;
  let tone: "good" | "warn" | "neutral" = "neutral";
  let action: NextStepProps | undefined = practise;
  if (h.kind === "none") {
    answer = t("answer.none", { count: MIN_GAMES });
    // LowData already shows the sync prompt when data is thin; don't repeat it.
    if (total >= LOW_DATA.patterns) action = { label: tn("syncMore"), href: "/games" };
    else action = undefined;
  } else if (h.kind === "best" || openingVerdict(h.worst) !== "work") {
    // Only claim a struggle when the verdict backs it up.
    answer = t("answer.best", { best: h.best.name });
    tone = openingVerdict(h.best) === "keep" ? "good" : "neutral";
  } else {
    answer = t("answer.both", { best: h.best.name, worst: h.worst.name });
    tone = "warn";
    if (h.worst.first_mistake) {
      const key = rowKey(h.worst);
      action = {
        label: t("whereWrong"),
        onClick: () => {
          setOpen(key);
          requestAnimationFrame(() =>
            document.getElementById(`opening-${key}`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
          );
        },
      };
    }
  }

  const tabs: Colour[] = ["white", "black"];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={tp("basedOn", { count: total })}
        action={<GameFilterBar filters={filters} onChange={setFilters} />}
      />

      <LowData
        have={total}
        need={LOW_DATA.patterns}
        unit="games"
        unlocks={t("unlocks")}
        action={{ label: tn("syncMore"), href: "/games" }}
      />

      <div className="space-y-8">
        <PageAnswer question={t("question")} answer={answer} tone={tone} action={action} />

        <div
          role="tablist"
          aria-label={t("tabs.aria")}
          className="inline-flex rounded-xl border border-white/15 bg-white/5 p-1"
        >
          {tabs.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              id={`openings-tab-${c}`}
              aria-selected={active === c}
              aria-controls="openings-panel"
              onClick={() => {
                setTab(c);
                setOpen(null);
              }}
              className={`min-h-11 rounded-lg px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300 ${
                active === c ? "bg-accent-500 text-ink-950" : "text-white/75 hover:bg-white/10"
              }`}
            >
              {t(`tabs.${c}`)}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id="openings-panel"
          aria-labelledby={`openings-tab-${active}`}
          data-testid="openings-panel"
        >
          {rows.length === 0 ? (
            <p className="text-sm text-white/60">{t(`noColour.${active}`)}</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {rows.map((o) => (
                <OpeningCard
                  key={rowKey(o)}
                  row={o}
                  colour={active}
                  expanded={open === rowKey(o)}
                  onToggle={() => setOpen(open === rowKey(o) ? null : rowKey(o))}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OpeningCard({
  row,
  colour,
  expanded,
  onToggle,
}: {
  row: OpeningNode;
  colour: Colour;
  expanded: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("openings");
  const locale = useLocale();
  const games = num(row.games);
  const wins = num(row.wins);
  const draws = num(row.draws);
  const losses = num(row.losses);
  const verdict = openingVerdict(row);
  const key = rowKey(row);
  const fen = useMemo(() => positionFen(row.sample_moves_san), [row.sample_moves_san]);
  const pct = (n: number) => (games > 0 ? `${(n / games) * 100}%` : "0%");
  const numRow = (label: string, value: string) => (
    <>
      <dt className="text-white/50">{label}</dt>
      <dd>{value}</dd>
    </>
  );

  return (
    <div
      id={`opening-${key}`}
      className="surface-card flex scroll-mt-20 flex-col gap-3 rounded-2xl p-4"
      data-testid="opening-card"
    >
      <MoveBoard
        fen={fen}
        orientation={colour}
        ariaLabel={t("boardAria", { name: row.name })}
        size="sm"
      />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-semibold text-white">{row.name}</h3>
        {verdict !== "neutral" && (
          <span
            data-testid="verdict-chip"
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VERDICT_STYLE[verdict]}`}
          >
            {t(`verdict.${verdict}`)}
          </span>
        )}
      </div>
      <p className="text-sm text-white/70">{t("played", { count: games })}</p>

      <div>
        <div
          role="img"
          aria-label={t("wdl.aria", { won: wins, drew: draws, lost: losses })}
          className="flex h-2.5 overflow-hidden rounded-full bg-white/10"
        >
          <div className="bg-green-500" style={{ width: pct(wins) }} />
          <div className="bg-gray-400" style={{ width: pct(draws) }} />
          <div className="bg-red-500" style={{ width: pct(losses) }} />
        </div>
        <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-white/70">
          <span>{t("wdl.won", { count: wins })}</span>
          <span>{t("wdl.drew", { count: draws })}</span>
          <span>{t("wdl.lost", { count: losses })}</span>
        </p>
      </div>

      {row.first_mistake && (
        <div>
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`mistake-${key}`}
            onClick={onToggle}
            className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium text-white/85 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
          >
            {expanded ? t("hideWrong") : t("whereWrong")}
          </button>
          {expanded && (
            <div id={`mistake-${key}`} className="mt-3">
              <MistakeCard mistake={toCardMistake(row.first_mistake, locale)} compact />
            </div>
          )}
        </div>
      )}

      <ShowNumbers>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-white/75">
          {numRow(t("numbers.games"), games.toLocaleString(locale))}
          {numRow(t("numbers.score"), `${Math.round(openingScore(row) * 100)}%`)}
          {numRow(t("numbers.eco"), row.eco)}
          {row.avg_cpl !== null && row.avg_cpl !== undefined &&
            numRow(t("numbers.cpl"), num(row.avg_cpl).toFixed(1))}
        </dl>
      </ShowNumbers>
    </div>
  );
}

function OpeningsSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <div className="skeleton mb-2 h-7 w-48" />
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
