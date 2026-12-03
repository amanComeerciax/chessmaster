// Headline for the weekly digest: "better / same / worse than last week", from
// three deltas. Pure (no React, no network). Thresholds are deliberately wide
// enough that normal week-to-week noise reads as "about the same".

export type DigestTone = "good" | "warn" | "neutral";
export type DigestPart = "wins" | "accuracy" | "bigMistakes";
export type Direction = "up" | "down" | "flat" | "none";

/** Accuracy moves of at least this many points count as better / worse. */
export const ACCURACY_STEP = 1.0;
/** Big mistakes per game moving by at least this much counts as fewer / more. */
export const BIG_MISTAKE_STEP = 0.2;

export interface TileState {
  /** Which way the number moved ("none" = nothing to compare with). */
  direction: Direction;
  /** Whether moving up is the good direction for this measure. */
  upIsGood: boolean;
  /** true = the move helps the player, false = it hurts, null = flat or unknown. */
  good: boolean | null;
}

export type DigestHeadline =
  | { kind: "better"; tone: "good"; parts: DigestPart[]; tiles: Record<DigestPart, TileState> }
  | { kind: "worse"; tone: "warn"; parts: DigestPart[]; tiles: Record<DigestPart, TileState> }
  | { kind: "same"; tone: "neutral"; parts: DigestPart[]; tiles: Record<DigestPart, TileState> }
  | { kind: "notEnough"; tone: "neutral"; parts: DigestPart[]; tiles: Record<DigestPart, TileState> };

export interface DigestHeadlineInput {
  summary?: { total_games?: number | null } | null;
  improvement?: {
    has_comparison?: boolean;
    wins_change?: number | null;
    accuracy_change?: number | null;
    big_mistakes_per_game_change?: number | null;
  } | null;
}

const MAX_PARTS = 2;
const ORDER: DigestPart[] = ["wins", "accuracy", "bigMistakes"];
const UP_IS_GOOD: Record<DigestPart, boolean> = { wins: true, accuracy: true, bigMistakes: false };

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function tile(part: DigestPart, change: number | null): TileState {
  const upIsGood = UP_IS_GOOD[part];
  if (change === null) return { direction: "none", upIsGood, good: null };
  let direction: Direction = "flat";
  if (part === "wins") direction = change > 0 ? "up" : change < 0 ? "down" : "flat";
  else if (part === "accuracy")
    direction = change >= ACCURACY_STEP ? "up" : change <= -ACCURACY_STEP ? "down" : "flat";
  else direction = change >= BIG_MISTAKE_STEP ? "up" : change <= -BIG_MISTAKE_STEP ? "down" : "flat";
  const good = direction === "flat" ? null : (direction === "up") === upIsGood;
  return { direction, upIsGood, good };
}

export function digestHeadline(r: DigestHeadlineInput): DigestHeadline {
  const imp = r.improvement;
  const comparable = imp?.has_comparison !== false;
  const raw = (v: unknown): number | null => (comparable && finite(v) ? v : null);
  const tiles: Record<DigestPart, TileState> = {
    wins: tile("wins", raw(imp?.wins_change)),
    accuracy: tile("accuracy", raw(imp?.accuracy_change)),
    bigMistakes: tile("bigMistakes", raw(imp?.big_mistakes_per_game_change)),
  };

  const known = ORDER.filter((p) => tiles[p].direction !== "none");
  if ((r.summary?.total_games ?? 0) === 0 || known.length === 0) {
    return { kind: "notEnough", tone: "neutral", parts: [], tiles };
  }

  const goodParts = ORDER.filter((p) => tiles[p].good === true);
  const badParts = ORDER.filter((p) => tiles[p].good === false);

  if (goodParts.length > badParts.length) {
    return { kind: "better", tone: "good", parts: goodParts.slice(0, MAX_PARTS), tiles };
  }
  if (badParts.length > goodParts.length) {
    return { kind: "worse", tone: "warn", parts: badParts.slice(0, MAX_PARTS), tiles };
  }
  return { kind: "same", tone: "neutral", parts: [], tiles };
}
