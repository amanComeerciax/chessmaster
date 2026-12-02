// Headline for the endgame page: "You won {won} of the {total} endgames where
// you were clearly ahead." Pure (no React, no network).

export type EndgameTone = "good" | "warn" | "bad";
export type EndgameGrade = "good" | "ok" | "needsWork";

export type EndgameHeadline =
  | { kind: "none"; tone: "warn" }
  | { kind: "rate"; tone: EndgameTone; won: number; total: number };

// --- thresholds (share of clearly-winning endgames that were won) ---
/** At or above this share the tone is "good". */
export const GOOD_RATE_MIN = 0.75;
/** At or above this share (and below GOOD) the tone is "warn"; below it is "bad". */
export const WARN_RATE_MIN = 0.5;
/** A type card needs at least this many winning endgames before it gets a grade. */
export const TYPE_MIN_ADVANTAGE = 3;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Three-word grade for a 0..1 conversion rate. */
export function gradeWord(rate: number): EndgameGrade {
  const r = num(rate);
  if (r >= GOOD_RATE_MIN) return "good";
  if (r >= WARN_RATE_MIN) return "ok";
  return "needsWork";
}

export function endgameHeadline(
  conversion: { won: number; total: number } | null | undefined,
): EndgameHeadline {
  const total = Math.max(0, Math.round(num(conversion?.total)));
  if (total === 0) return { kind: "none", tone: "warn" };
  const won = Math.min(total, Math.max(0, Math.round(num(conversion?.won))));
  const rate = won / total;
  const tone: EndgameTone = rate >= GOOD_RATE_MIN ? "good" : rate >= WARN_RATE_MIN ? "warn" : "bad";
  return { kind: "rate", tone, won, total };
}
