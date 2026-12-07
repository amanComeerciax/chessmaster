"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Chess } from "chess.js";
import { Crosshair } from "lucide-react";
import { api } from "@/lib/api";
import type { OpponentOpening, ScoutPlanItem, ScoutReport } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";
import PageAnswer from "@/components/insight/PageAnswer";
import MoveBoard from "@/components/insight/MoveBoard";
import ShowNumbers from "@/components/insight/ShowNumbers";
import NextStep from "@/components/insight/NextStep";
import { scoutHeadline } from "@/lib/scoutHeadline";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
/** Fewer analyzed games than this and we say the picture is thin. */
const THIN_GAMES = 10;
const TOP_OPENINGS = 3;

type Colour = "white" | "black";
type Failure = "notFound" | "generic";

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

export default function ScoutingPage() {
  const t = useTranslations("scouting");
  const trp = useTranslations("ratingPredictor");

  const [username, setUsername] = useState("");
  const [platform, setPlatform] = useState("chesscom");
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [report, setReport] = useState<ScoutReport | null>(null);
  const [asked, setAsked] = useState<{ username: string; platform: string } | null>(null);
  const reqId = useRef(0);

  const platformName = (p: string) =>
    trp.has(`pool.platform.${p}`) ? trp(`pool.platform.${p}`) : p;

  const handleScout = async (e?: FormEvent) => {
    e?.preventDefault();
    const name = username.trim();
    if (!name) return;
    const id = ++reqId.current;
    setLoading(true);
    setFailure(null);
    setReport(null);
    setAsked({ username: name, platform });
    try {
      const data = await api.scoutOpponent({ opponent_username: name, platform });
      if (id !== reqId.current) return;
      if (data?.status === "not_found") setFailure("notFound");
      else if (!data || data.status === "unavailable") setFailure("generic");
      else setReport(data);
    } catch (err) {
      if (id !== reqId.current) return;
      setFailure((err as { status?: number })?.status === 404 ? "notFound" : "generic");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />

      <form onSubmit={handleScout} className="surface-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor="scout-username" className="text-sm font-medium text-white/80">
              {t("form.username")}
            </label>
            <input
              id="scout-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-ink-800 px-4 py-2.5 text-sm text-white transition-colors placeholder-white/40 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500/30"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="scout-platform" className="text-sm font-medium text-white/80">
              {t("form.platform")}
            </label>
            <select
              id="scout-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-ink-800 px-3 py-2.5 text-sm text-white/80 transition-colors hover:border-white/20 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500/30"
            >
              <option value="chesscom">{platformName("chesscom")}</option>
              <option value="lichess">{platformName("lichess")}</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!username.trim()}
            className="btn-press rounded-lg bg-accent-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-accent-500 disabled:cursor-not-allowed disabled:bg-ink-700 disabled:text-white/40"
          >
            {loading ? t("form.loading") : t("form.submit")}
          </button>
        </div>
        {loading && asked && (
          <p role="status" className="mt-3 text-xs text-white/55">
            {t("form.loadingNote", { platform: platformName(asked.platform) })}
          </p>
        )}
      </form>

      {failure === "notFound" && asked && (
        <div role="alert" className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-sm text-white/70">
            {t("notFound", { username: asked.username, platform: platformName(asked.platform) })}
          </p>
        </div>
      )}
      {failure === "generic" && (
        <div role="alert" className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
          <p className="text-sm text-white/70">{t("error.message")}</p>
          <button
            type="button"
            onClick={() => handleScout()}
            className="mt-4 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
          >
            {t("error.retry")}
          </button>
        </div>
      )}

      {!report && !loading && !failure && (
        <EmptyState icon={Crosshair} title={t("empty.title")} description={t("empty.description")} />
      )}
      {report && <ScoutResults report={report} platformName={platformName} />}
    </div>
  );
}

function ScoutResults({
  report,
  platformName,
}: {
  report: ScoutReport;
  platformName: (p: string) => string;
}) {
  const t = useTranslations("scouting");
  const { opponent } = report;
  const headline = scoutHeadline(report);

  if (headline.kind === "noGames") {
    return (
      <PageAnswer
        question={t("question")}
        tone="neutral"
        answer={t("answer.noGames", { username: opponent.username })}
      />
    );
  }

  const games = opponent.games_analyzed;
  const thin = games < THIN_GAMES;
  const answer = [
    t(`answer.${headline.key}`, {
      firstMove: headline.params.firstMove ?? "",
      opening: headline.params.opening ?? "",
    }),
    headline.params.side && headline.params.side !== "unknown"
      ? t(`answer.side.${headline.params.side}`)
      : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <PageAnswer question={t("question")} tone={headline.tone} answer={answer} />
      <p data-testid="based-on" className="text-sm text-white/65">
        {thin ? t("answer.thin", { count: games }) : t("answer.basedOn", { count: games })}
      </p>

      <section aria-labelledby="scout-expect" className="space-y-4">
        <h2 id="scout-expect" className="text-lg font-semibold text-white">
          {t("expect.title")}
        </h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <OpeningGroup colour="white" openings={report.opponent_white_openings} />
          <OpeningGroup colour="black" openings={report.opponent_black_openings} />
        </div>
      </section>

      <PlanSection plan={report.plan} />

      <div className="surface-card p-4">
        <ShowNumbers>
          <NumbersPanel report={report} platformName={platformName} />
        </ShowNumbers>
      </div>
    </div>
  );
}

/** Top openings of one opponent colour. The user plays the other colour. */
function OpeningGroup({ colour, openings }: { colour: Colour; openings: OpponentOpening[] }) {
  const t = useTranslations("scouting");
  const userColour: Colour = colour === "white" ? "black" : "white";
  const top = (openings ?? []).slice(0, TOP_OPENINGS);

  return (
    <div data-testid={`expect-${colour}`} className="space-y-3">
      <h3 className="text-base font-semibold text-white">{t(`expect.${colour}`)}</h3>
      {top.length === 0 ? (
        <p className="text-sm text-white/55">{t("expect.none")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {top.map((o) => (
            <OpeningCard key={`${o.eco}-${o.name}`} opening={o} orientation={userColour} />
          ))}
        </div>
      )}
    </div>
  );
}

function OpeningCard({
  opening,
  orientation,
}: {
  opening: OpponentOpening;
  orientation: Colour;
}) {
  const t = useTranslations("scouting");
  const moves = opening.sample_moves_san;
  const fen = useMemo(() => positionFen(moves), [moves]);
  const outOfTen = Math.round(opening.frequency_pct / 10);
  const total =
    opening.total_games && opening.total_games > 0
      ? opening.total_games
      : Math.max(opening.games, Math.round(opening.games / Math.max(opening.frequency_pct / 100, 0.01)));
  const rec = opening.your_record;

  return (
    <div data-testid="scout-card" className="surface-card flex flex-col gap-3 rounded-2xl p-4">
      {moves && moves.length > 0 && (
        <MoveBoard
          fen={fen}
          orientation={orientation}
          ariaLabel={t("expect.boardAria", { name: opening.name })}
          size="sm"
        />
      )}
      <h4 className="text-base font-semibold text-white">{opening.name}</h4>
      <p className="text-sm text-white/70">
        {outOfTen > 0 ? t("expect.frequency", { n: opening.games, total }) : t("expect.rarely")}
      </p>
      <p className="text-sm text-white/70">
        {rec && rec.games > 0
          ? t("expect.yourRecord", { won: rec.wins, drawn: rec.draws, lost: rec.losses })
          : t("expect.yourRecordNone")}
      </p>
    </div>
  );
}

function PlanSection({ plan }: { plan: ScoutReport["plan"] }) {
  const t = useTranslations("scouting");
  if (!plan) return null;

  const items = (["white", "black"] as const)
    .map((c) => ({ colour: c, item: c === "white" ? plan.as_white : plan.as_black }))
    .filter((x): x is { colour: Colour; item: ScoutPlanItem } => !!x.item && x.item.kind !== "none");
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="scout-plan" className="space-y-3">
      <h2 id="scout-plan" className="text-lg font-semibold text-white">
        {t("plan.title")}
      </h2>
      <div className="space-y-4">
        {items.map(({ colour, item }) => {
          // "avoid" from the backend means the user scores poorly here: it is
          // preparation, never a promise they can steer away from it.
          const prepare = item.kind === "avoid";
          return (
            <NextStep
              key={colour}
              href="/openings"
              label={t(`plan.${colour}.${prepare ? "prepare" : "expect"}`, { name: item.name })}
              reason={t(prepare ? "plan.reasonPrepare" : "plan.reasonExpect")}
            />
          );
        })}
      </div>
    </section>
  );
}

function NumbersPanel({
  report,
  platformName,
}: {
  report: ScoutReport;
  platformName: (p: string) => string;
}) {
  const t = useTranslations("scouting");
  const { opponent } = report;
  const lists: { colour: Colour; openings: OpponentOpening[] }[] = [
    { colour: "white", openings: report.opponent_white_openings ?? [] },
    { colour: "black", openings: report.opponent_black_openings ?? [] },
  ];

  return (
    <div className="space-y-4 text-sm text-white/75">
      <ul className="space-y-1">
        {opponent.latest_rating != null && (
          <li>
            {platformName(opponent.platform)} ·{" "}
            {t("numbers.ratingLatest", { rating: opponent.latest_rating })}
          </li>
        )}
        {lists[0].openings.length > 0 && (
          <li>{t("numbers.winWhite", { pct: opponent.white_win_rate })}</li>
        )}
        {lists[1].openings.length > 0 && (
          <li>{t("numbers.winBlack", { pct: opponent.black_win_rate })}</li>
        )}
      </ul>
      {lists.map(({ colour, openings }) =>
        openings.length === 0 ? null : (
          <div key={colour}>
            <h3 className="mb-1 font-semibold text-white">
              {t(colour === "white" ? "numbers.listWhite" : "numbers.listBlack")}
            </h3>
            <ul className="space-y-2">
              {openings.map((o) => (
                <li key={`${o.eco}-${o.name}`}>
                  <p>
                    {t("numbers.row", {
                      eco: o.eco,
                      name: o.name,
                      pct: o.frequency_pct,
                      won: o.wins,
                      drawn: o.draws,
                      lost: o.losses,
                    })}
                  </p>
                  <p className="text-white/55">
                    {o.your_record && o.your_record.games > 0 && o.your_record.score_pct != null
                      ? t("numbers.yours", {
                          score: o.your_record.score_pct,
                          games: o.your_record.games,
                        })
                      : o.your_record && o.your_record.games > 0
                        ? t("numbers.yoursFew", { games: o.your_record.games })
                        : t("numbers.yoursNone")}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ),
      )}
    </div>
  );
}
