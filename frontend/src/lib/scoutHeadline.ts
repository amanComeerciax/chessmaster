// Headline for the opponent scout: what they usually play and how the user
// does against it. Pure (no React, no network). The page turns `key` and
// `params` into words.

import type { OpponentOpening, ScoutReport } from "@/lib/types";

export type ScoutTone = "good" | "warn" | "neutral";
export type ScoutKey =
  | "noGames"
  | "unavailable"
  | "openBoth"
  | "openMove"
  | "openingWhite"
  | "openingBlack"
  | "openNone";
/** How the user fares against the headline opening. */
export type ScoutSide = "strong" | "weak" | "even" | "unknown";

/** Games of theirs needed before we name their usual first move. */
export const MIN_FIRST_MOVE_GAMES = 5;
/** Games the user needs against an opening before we judge the record. */
export const MIN_YOUR_GAMES = 3;

export interface ScoutHeadlineParams {
  /** SAN of their most common first move as White (no move number). */
  firstMove?: string;
  /** Their most played opening (White first, else Black). Name stays English. */
  opening?: string;
  side?: ScoutSide;
}

export interface ScoutHeadline {
  kind: "noGames" | "unavailable" | "ok";
  tone: ScoutTone;
  /** Message key under `scouting.answer`. */
  key: ScoutKey;
  params: ScoutHeadlineParams;
}

export function scoutSide(o: OpponentOpening | undefined): ScoutSide {
  const r = o?.your_record;
  if (!r || r.score_pct == null || r.games < MIN_YOUR_GAMES) return "unknown";
  if (r.score_pct >= 55) return "strong";
  if (r.score_pct < 45) return "weak";
  return "even";
}

export function scoutHeadline(report: ScoutReport | null | undefined): ScoutHeadline {
  if (!report) return { kind: "noGames", tone: "neutral", key: "noGames", params: {} };
  if (report.status === "unavailable") {
    return { kind: "unavailable", tone: "neutral", key: "unavailable", params: {} };
  }
  if (
    report.status === "no_games" ||
    report.status === "not_found" ||
    report.opponent.games_analyzed === 0
  ) {
    return { kind: "noGames", tone: "neutral", key: "noGames", params: {} };
  }

  const first = report.first_moves?.white?.[0];
  const firstMove = first && first.games >= MIN_FIRST_MOVE_GAMES ? first.move : undefined;
  const white = report.opponent_white_openings?.[0];
  const black = white ? undefined : report.opponent_black_openings?.[0];
  const top = white ?? black;
  const side = top ? scoutSide(top) : "unknown";
  const tone: ScoutTone = side === "strong" ? "good" : side === "weak" ? "warn" : "neutral";

  const params: ScoutHeadlineParams = {};
  if (firstMove) params.firstMove = firstMove;
  if (top) {
    params.opening = top.name;
    params.side = side;
  }

  let key: ScoutKey;
  if (firstMove && white) key = "openBoth";
  else if (firstMove) key = "openMove";
  else if (white) key = "openingWhite";
  else if (black) key = "openingBlack";
  else key = "openNone";

  return { kind: "ok", tone, key, params };
}
