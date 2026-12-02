// Headline and verdict for the openings page. Pure (no React, no network).
// Score = (wins + half the draws) / games, the usual chess scoring.

export interface OpeningScoreRow {
  games: number;
  wins: number;
  draws: number;
  losses?: number;
}

export type OpeningVerdict = "keep" | "work" | "neutral" | "few";

export type OpeningHeadline<T extends OpeningScoreRow> =
  | { kind: "none" }
  | { kind: "best"; best: T }
  | { kind: "both"; best: T; worst: T };

// --- thresholds ---
/** An opening needs at least this many games to be judged or headlined. */
export const MIN_GAMES = 5;
/** Score at or above this is "keep playing". */
export const KEEP_MIN_SCORE = 0.55;
/** Score below this is "needs work". Between the two is neutral (no chip). */
export const WORK_MAX_SCORE = 0.45;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function openingScore(row: OpeningScoreRow): number {
  const games = num(row.games);
  if (games <= 0) return 0;
  return (num(row.wins) + 0.5 * num(row.draws)) / games;
}

export function openingVerdict(row: OpeningScoreRow): OpeningVerdict {
  if (num(row.games) < MIN_GAMES) return "few";
  const s = openingScore(row);
  if (s >= KEEP_MIN_SCORE) return "keep";
  if (s < WORK_MAX_SCORE) return "work";
  return "neutral";
}

/** Best and worst opening among rows with enough games. Pass rows of one colour. */
export function openingHeadline<T extends OpeningScoreRow>(rows: T[]): OpeningHeadline<T> {
  const ok = rows.filter((r) => num(r.games) >= MIN_GAMES);
  if (ok.length === 0) return { kind: "none" };
  // Higher score first; more games breaks ties.
  const sorted = [...ok].sort(
    (a, b) => openingScore(b) - openingScore(a) || num(b.games) - num(a.games),
  );
  const best = sorted[0];
  const worst = [...sorted]
    .reverse()
    .sort((a, b) => openingScore(a) - openingScore(b) || num(b.games) - num(a.games))[0];
  if (worst !== best && openingScore(worst) < openingScore(best)) return { kind: "both", best, worst };
  return { kind: "best", best };
}
