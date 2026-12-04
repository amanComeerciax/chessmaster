// Headline for the games list: which game should the user look at first?
// Pure (no React, no network). The page turns `key` and `game` into words.

import type { GameSummary } from "@/lib/types";

export type GamesTone = "good" | "warn" | "neutral";
/** Message key under `games.answer`. */
export type GamesKey = "threwWin" | "comeback" | "newest" | "analyze";

export interface GamesHeadline {
  tone: GamesTone;
  key: GamesKey;
  /** The game to open ("analyze" points at the newest game still to analyze). */
  game: GameSummary;
}

const time = (g: GameSummary) => {
  const t = Date.parse(g.played_at);
  return Number.isNaN(t) ? 0 : t;
};

/** Newest first; the first match wins on ties so API order breaks them. */
function newest(
  games: GameSummary[],
  keep: (g: GameSummary) => boolean,
): GameSummary | undefined {
  let best: GameSummary | undefined;
  for (const g of games) {
    if (!keep(g)) continue;
    if (!best || time(g) > time(best)) best = g;
  }
  return best;
}

/**
 * Newest game you threw away, else the newest comeback, else the newest
 * analyzed game, else (nothing analyzed) a prompt to analyze the newest game.
 * Null for an empty page.
 */
export function gamesHeadline(games: GameSummary[]): GamesHeadline | null {
  if (games.length === 0) return null;

  const threw = newest(games, (g) => g.review_flag === "threw_win");
  if (threw) return { tone: "warn", key: "threwWin", game: threw };

  const back = newest(games, (g) => g.review_flag === "comeback");
  if (back) return { tone: "good", key: "comeback", game: back };

  const analyzed = newest(games, (g) => g.is_analyzed);
  if (analyzed) return { tone: "neutral", key: "newest", game: analyzed };

  return { tone: "neutral", key: "analyze", game: newest(games, () => true)! };
}
