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

// --- endgame types ---
export type EndgameTypeId = "rook" | "pawn" | "minor" | "queen" | "mixed" | "other";

/** Maps the backend's English type label to a translatable id (unknown -> "other"). */
export function endgameTypeId(type: string | null | undefined): EndgameTypeId {
  switch ((type ?? "").trim().toLowerCase()) {
    case "rook endgame":
      return "rook";
    case "king + pawn":
      return "pawn";
    case "bishop endgame":
    case "knight endgame":
    case "bishop vs knight":
      return "minor";
    case "queen endgame":
      return "queen";
    case "rook + minor piece":
    case "complex endgame":
      return "mixed";
    default:
      return "other";
  }
}

export interface TypeCard {
  id: EndgameTypeId;
  games: number;
  hadAdvantage: number;
  converted: number;
  /** 0..1, or null when there were no clearly-winning endgames of this type. */
  rate: number | null;
  /** Null until there are TYPE_MIN_ADVANTAGE winning endgames of this type. */
  grade: EndgameGrade | null;
  avgCpl: number;
  blunders: number;
}

interface RawType {
  type: string;
  games: number;
  had_advantage: number;
  converted: number;
  avg_cpl: number;
  total_blunders: number;
}

/** Merges backend rows that share a type id (e.g. bishop + knight -> minor), biggest first. */
export function typeCards(rows: RawType[] | null | undefined): TypeCard[] {
  const acc = new Map<EndgameTypeId, { games: number; had: number; conv: number; cplSum: number; blunders: number }>();
  for (const r of rows ?? []) {
    const id = endgameTypeId(r.type);
    const a = acc.get(id) ?? { games: 0, had: 0, conv: 0, cplSum: 0, blunders: 0 };
    const games = num(r.games);
    a.games += games;
    a.had += num(r.had_advantage);
    a.conv += num(r.converted);
    a.cplSum += num(r.avg_cpl) * games;
    a.blunders += num(r.total_blunders);
    acc.set(id, a);
  }
  return [...acc.entries()]
    .map(([id, a]) => {
      const rate = a.had > 0 ? a.conv / a.had : null;
      return {
        id,
        games: a.games,
        hadAdvantage: a.had,
        converted: a.conv,
        rate,
        grade: rate !== null && a.had >= TYPE_MIN_ADVANTAGE ? gradeWord(rate) : null,
        avgCpl: a.games > 0 ? Math.round((a.cplSum / a.games) * 10) / 10 : 0,
        blunders: a.blunders,
      };
    })
    .sort((x, y) => y.games - x.games);
}
