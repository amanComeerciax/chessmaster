"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Loader2, RefreshCw, Swords, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { runAnalysis } from "@/lib/analyze";
import { isAnalysisBusyError } from "@/lib/analysisBusy";
import { emitDataRefresh, useDataRefresh } from "@/lib/useDataRefresh";
import { gamesHeadline } from "@/lib/gamesHeadline";
import type { GameSummary } from "@/lib/types";
import AccuracyBadge from "@/components/insight/AccuracyBadge";
import PageAnswer from "@/components/insight/PageAnswer";
import NextStep from "@/components/insight/NextStep";
import { PageHeader, EmptyState } from "@/components/ui/page-kit";

const selectClass =
  "bg-ink-800 border border-white/10 rounded-lg px-3 py-2 min-h-11 text-sm text-gray-300 transition-colors hover:border-white/20 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500/30";

const RESULT_TONE: Record<string, string> = {
  win: "bg-green-500/15 text-green-400",
  loss: "bg-red-500/15 text-red-400",
};

export default function GamesPage() {
  const t = useTranslations("games");
  const td = useTranslations("dashboard");
  const trp = useTranslations("ratingPredictor");
  const locale = useLocale();
  const router = useRouter();

  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [platform, setPlatform] = useState<string>("");
  const [result, setResult] = useState<string>("");
  const [running, setRunning] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, "failed" | "busy">>({});

  const reqId = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadGames = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setLoadFailed(false);
    try {
      const params: Record<string, string> = {};
      if (platform) params.platform = platform;
      if (result) params.result = result;
      const data = await api.getGames(params);
      if (id !== reqId.current) return; // a newer filter change superseded this
      setGames(data);
    } catch {
      if (id !== reqId.current) return;
      setLoadFailed(true);
    }
    if (id === reqId.current) setLoading(false);
  }, [platform, result]);

  useEffect(() => {
    loadGames();
  }, [loadGames]);
  useDataRefresh(loadGames);

  const analyze = useCallback(
    async (gameId: string) => {
      if (running) return;
      setRunning(gameId);
      setFailed((f) => {
        const next = { ...f };
        delete next[gameId];
        return next;
      });
      try {
        // Same browser-side queue and engine as the sidebar, limited to one game.
        await runAnalysis(() => {}, { gameId });
        emitDataRefresh();
      } catch (err) {
        if (mounted.current)
          setFailed((f) => ({ ...f, [gameId]: isAnalysisBusyError(err) ? "busy" : "failed" }));
      }
      if (mounted.current) setRunning(null);
    },
    [running],
  );

  const platformName = (p: string) =>
    trp.has(`pool.platform.${p}`) ? trp(`pool.platform.${p}`) : p;
  const resultWord = (r: string) => (td.has(r) ? td(r) : r);
  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(locale);
  const filtered = Boolean(platform || result);
  const headline = useMemo(() => gamesHeadline(games), [games]);

  const resultPill = (game: GameSummary) => (
    <span
      className={`px-2.5 py-1 rounded-md text-xs font-semibold uppercase tracking-wide ${
        RESULT_TONE[game.result] ?? "bg-yellow-500/15 text-yellow-400"
      }`}
    >
      {resultWord(game.result)}
    </span>
  );

  const chip = (game: GameSummary) => {
    if (!game.review_flag) return null;
    const threw = game.review_flag === "threw_win";
    const Icon = threw ? AlertTriangle : TrendingUp;
    return (
      <span
        data-flag={game.review_flag}
        className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium ${
          threw
            ? "border-yellow-400/30 bg-yellow-400/10 text-yellow-300"
            : "border-green-400/30 bg-green-400/10 text-green-300"
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {t("worthALook.label")}: {t(threw ? "worthALook.threwWin" : "worthALook.comeback")}
        </span>
      </span>
    );
  };

  const analyzeButton = (game: GameSummary) => {
    const busy = running === game.id;
    return (
      <div className="flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            analyze(game.id);
          }}
          disabled={running !== null}
          aria-label={t("analyzeAria", { opponent: game.opponent_name })}
          className="relative z-10 inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-accent-500/40 px-3 text-sm font-medium text-accent-300 transition-colors hover:bg-accent-500/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-300"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {busy ? t("analyzing") : t("analyze")}
        </button>
        {failed[game.id] && (
          <p role="alert" className="text-xs text-red-400">
            {failed[game.id] === "busy" ? t("analyzeBusy") : t("analyzeFailed")}
          </p>
        )}
      </div>
    );
  };

  const accuracyOrAnalyze = (game: GameSummary) =>
    game.is_analyzed || game.accuracy !== null ? (
      <AccuracyBadge
        value={game.accuracy}
        source={game.accuracy_source}
        platformName={game.platform === "lichess" || game.platform === "chesscom" ? platformName(game.platform) : undefined}
      />
    ) : (
      analyzeButton(game)
    );

  // Row click is a convenience; the opponent link is the real keyboard target.
  const rowClick = (e: React.MouseEvent, id: string) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    router.push(`/games/${id}`);
  };

  let body: React.ReactNode;
  if (loading && games.length === 0 && !loadFailed) {
    body = <GamesTableSkeleton />;
  } else if (loadFailed) {
    body = (
      <div role="alert" className="surface-card p-6 text-center space-y-3">
        <h3 className="text-lg font-semibold text-white">{t("loadFailed.title")}</h3>
        <p className="text-sm text-white/55">{t("loadFailed.body")}</p>
        <button
          type="button"
          onClick={loadGames}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent-500 px-5 text-sm font-semibold text-ink-950 hover:bg-accent-400"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t("loadFailed.retry")}
        </button>
      </div>
    );
  } else if (games.length === 0) {
    body = (
      <EmptyState
        icon={Swords}
        title={filtered ? t("empty.filteredTitle") : t("empty.title")}
        description={filtered ? t("empty.filteredBody") : t("empty.body")}
      />
    );
  } else {
    const cols = ["date", "opponent", "opening", "result", "rating", "accuracy", "platform"] as const;
    body = (
      <>
        {headline && (
          <PageAnswer
            question={t("answer.question")}
            answer={t(`answer.${headline.key}`, { opponent: headline.game.opponent_name })}
            tone={headline.tone}
            action={
              headline.key === "analyze"
                ? {
                    label: t("answer.analyzeNow"),
                    onClick: () => analyze(headline.game.id),
                  }
                : { label: t("answer.review"), href: `/games/${headline.game.id}` }
            }
          />
        )}

        {/* Desktop table */}
        <div
          data-testid="games-table"
          className="hidden md:block surface-card overflow-hidden animate-fade-in-up"
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700/50 text-gray-400 text-xs uppercase tracking-wider">
                {cols.map((c) => (
                  <th
                    key={c}
                    className={`p-4 font-medium ${
                      c === "date" || c === "opponent" || c === "opening" ? "text-left" : "text-center"
                    }`}
                  >
                    {t(`columns.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {games.map((game) => (
                <tr
                  key={game.id}
                  onClick={(e) => rowClick(e, game.id)}
                  className="border-b border-gray-800/50 hover:bg-white/[0.05] focus-within:bg-white/[0.05] transition-colors cursor-pointer group"
                >
                  <td className="p-4 text-gray-300">{formatDate(game.played_at)}</td>
                  <td className="p-4 font-medium">
                    <Link
                      href={`/games/${game.id}`}
                      aria-label={t("openGame", { opponent: game.opponent_name })}
                      className="inline-flex min-h-11 items-center text-gray-200 hover:text-white focus-visible:outline-2 focus-visible:outline-accent-300"
                    >
                      {game.opponent_name}
                    </Link>
                    {game.review_flag && (
                      <div className="mt-1">
                        {chip(game)}
                      </div>
                    )}
                  </td>
                  <td className="p-4 text-gray-400 text-xs max-w-[200px] truncate">
                    {game.opening_name || game.opening_eco || "—"}
                  </td>
                  <td className="p-4 text-center">
                    {resultPill(game)}
                  </td>
                  <td className="p-4 text-center text-gray-300 font-mono text-sm">
                    {game.player_rating || "–"}
                  </td>
                  <td className="p-4 text-center text-gray-400">
                    <div className="flex justify-center">{accuracyOrAnalyze(game)}</div>
                  </td>
                  <td className="p-4 text-center">
                    <span className="text-xs text-gray-500 px-2 py-0.5 bg-gray-800/50 rounded">
                      {platformName(game.platform)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards: the link is stretched over the card; the button sits above it. */}
        <ul data-testid="games-cards" className="md:hidden space-y-2">
          {games.map((game) => (
            <li key={game.id} className="relative surface-card p-4 min-w-0 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <Link
                  href={`/games/${game.id}`}
                  aria-label={t("openGame", { opponent: game.opponent_name })}
                  className="min-w-0 truncate font-medium text-gray-200 after:absolute after:inset-0 after:content-['']"
                >
                  {game.opponent_name}
                </Link>
                {resultPill(game)}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-400">
                <span>{formatDate(game.played_at)}</span>
                <span className="font-mono">{game.player_rating || "–"}</span>
                <span className="rounded bg-gray-800/50 px-1.5 py-0.5">
                  {platformName(game.platform)}
                </span>
              </div>
              {chip(game)}
              {game.opening_name && (
                <p className="text-xs text-gray-500 truncate">{game.opening_name}</p>
              )}
              <div className="relative z-10 flex items-center">{accuracyOrAnalyze(game)}</div>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        action={
          <div className="flex flex-wrap gap-2.5">
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className={selectClass}
              aria-label={t("filters.platform")}
            >
              <option value="">{t("filters.allPlatforms")}</option>
              <option value="chesscom">{platformName("chesscom")}</option>
              <option value="lichess">{platformName("lichess")}</option>
            </select>
            <select
              value={result}
              onChange={(e) => setResult(e.target.value)}
              className={selectClass}
              aria-label={t("filters.result")}
            >
              <option value="">{t("filters.allResults")}</option>
              <option value="win">{t("filters.wins")}</option>
              <option value="loss">{t("filters.losses")}</option>
              <option value="draw">{t("filters.draws")}</option>
            </select>
          </div>
        }
      />
      {body}
    </div>
  );
}

function GamesTableSkeleton() {
  return (
    <div className="surface-card overflow-hidden animate-fade-in">
      <div className="p-4 border-b border-gray-700/50">
        <div className="skeleton h-4 w-full" />
      </div>
      {[...Array(8)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 p-4 border-b border-gray-800/30">
          <div className="skeleton h-4 w-20" />
          <div className="skeleton h-4 w-28" />
          <div className="skeleton h-4 w-32 hidden md:block" />
          <div className="skeleton h-5 w-12 ml-auto" />
          <div className="skeleton h-4 w-12 hidden md:block" />
        </div>
      ))}
    </div>
  );
}
