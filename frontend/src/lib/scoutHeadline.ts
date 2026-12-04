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
/** Share of their White games a first move needs before we call it their usual. */
export const MIN_FIRST_MOVE_PCT = 50;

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
  const firstMove =
    first && first.games >= MIN_FIRST_MOVE_GAMES && first.pct >= MIN_FIRST_MOVE_PCT
      ? first.move
      : undefined;
  const white = report.opponent_white_openings?.[0];
  const black = report.opponent_black_openings?.[0];

  // "Open with 1.X and play <opening>" is only honest when that opening
  // really starts with 1.X; otherwise name the move alone, with no verdict.
  if (firstMove && white && white.sample_moves_san?.[0] === firstMove) {
    const top = white;
    const side = scoutSide(top);
    const tone: ScoutTone = side === "strong" ? "good" : side === "weak" ? "warn" : "neutral";
    return { kind: "ok", tone, key: "openBoth", params: { firstMove, opening: top.name, side } };
  }
  if (firstMove) {
    return { kind: "ok", tone: "neutral", key: "openMove", params: { firstMove } };
  }
  const top = white ?? black;
  if (!top) return { kind: "ok", tone: "neutral", key: "openNone", params: {} };
  const side = scoutSide(top);
  const tone: ScoutTone = side === "strong" ? "good" : side === "weak" ? "warn" : "neutral";
  return {
    kind: "ok",
    tone,
    key: white ? "openingWhite" : "openingBlack",
    params: { opening: top.name, side },
  };
}
