// The Capablanca coach: turns a live position into the three-question loop with
// concrete answers, plus a rule tag for a suggested move. Pure functions over a
// chess.js game so they're unit-testable (see coach.test.ts).
//
// The threat check is deliberately conservative — it flags the beginner-killer
// (a piece attacked and not adequately defended) using chess.js `attackers`,
// rather than guessing at deep tactics. The engine, not this file, decides what
// move to actually recommend; this file explains it in Capablanca's language.

import { Chess, SQUARES, type Color, type PieceSymbol, type Square } from "chess.js";
import { RULES_BY_PHASE, type GamePhase, type Rule } from "./capablanca";

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME: Record<PieceSymbol, string> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

const HOME: Record<Color, Partial<Record<PieceSymbol, Square[]>>> = {
  w: { n: ["b1", "g1"], b: ["c1", "f1"] },
  b: { n: ["b8", "g8"], b: ["c8", "f8"] },
};

function kingSquare(chess: Chess, color: Color): Square | null {
  for (const sq of SQUARES) {
    const p = chess.get(sq);
    if (p && p.type === "k" && p.color === color) return sq;
  }
  return null;
}

export function detectPhase(chess: Chess): GamePhase {
  const pieces = chess.board().flat().filter(Boolean) as { type: PieceSymbol }[];
  const queens = pieces.filter((p) => p.type === "q").length;
  const heavy = pieces.filter((p) => p.type !== "p" && p.type !== "k").length;
  if (queens === 0 || heavy <= 6) return "endgame";
  const fullmove = Number(chess.fen().split(/\s+/)[5] || "1");
  return fullmove <= 10 ? "opening" : "middlegame";
}

/** A message key under the `coach` namespace plus params. `piece` is a piece name
 * (pawn, knight, ...) that the renderer translates via the `pieces` namespace. */
export type CoachMsg = { key: string; params?: Record<string, string | number> };

export type Threat = { square: Square; msg: CoachMsg };

/** Pieces of the side to move that are attacked and not adequately defended. */
export function findThreats(chess: Chess): Threat[] {
  const me = chess.turn();
  const opp: Color = me === "w" ? "b" : "w";
  const threats: Threat[] = [];

  const ksq = kingSquare(chess, me);
  if (ksq && chess.attackers(ksq, opp).length > 0) {
    threats.push({ square: ksq, msg: { key: "threat.check" } });
  }

  for (const sq of SQUARES) {
    const pc = chess.get(sq);
    if (!pc || pc.color !== me || pc.type === "k") continue;
    const attackers = chess.attackers(sq, opp);
    if (attackers.length === 0) continue;
    const defenders = chess.attackers(sq, me);
    const cheapestAttacker = Math.min(...attackers.map((a) => VALUE[chess.get(a)!.type]));
    const undefended = defenders.length === 0;
    // A real threat: the piece is undefended, or a cheaper piece attacks it, or
    // more attackers than defenders.
    if (undefended || cheapestAttacker < VALUE[pc.type] || attackers.length > defenders.length) {
      threats.push({
        square: sq,
        msg: {
          key: undefended ? "threat.attackedUndefended" : "threat.attacked",
          params: { piece: NAME[pc.type], square: sq },
        },
      });
    }
  }
  return threats;
}

export type Suggestion = { square: Square; msg: CoachMsg } | null;

/** The least-active piece to improve (undeveloped minors first, then lowest mobility). */
export function leastActivePiece(chess: Chess): Suggestion {
  const me = chess.turn();

  // 1. Undeveloped minor pieces still on their home squares.
  for (const type of ["n", "b"] as PieceSymbol[]) {
    for (const sq of HOME[me][type] ?? []) {
      const p = chess.get(sq);
      if (p && p.type === type && p.color === me) {
        return { square: sq, msg: { key: "suggest.undeveloped", params: { piece: NAME[type], square: sq } } };
      }
    }
  }

  // 2. Otherwise the piece (not king/pawn) with the fewest available squares.
  let worst: { sq: Square; type: PieceSymbol; mobility: number } | null = null;
  for (const sq of SQUARES) {
    const p = chess.get(sq);
    if (!p || p.color !== me || p.type === "p" || p.type === "k") continue;
    const mobility = chess.moves({ square: sq, verbose: true }).length;
    if (!worst || mobility < worst.mobility) worst = { sq, type: p.type, mobility };
  }
  if (worst && worst.mobility <= 2) {
    return { square: worst.sq, msg: { key: "suggest.littleScope", params: { piece: NAME[worst.type], square: worst.sq } } };
  }
  return null;
}

/** Opponent pieces sitting on the side-to-move's half of the board. */
export function enemiesOnMyHalf(chess: Chess): Suggestion {
  const me = chess.turn();
  const opp: Color = me === "w" ? "b" : "w";
  const intruders: Square[] = [];
  for (const sq of SQUARES) {
    const p = chess.get(sq);
    if (!p || p.color !== opp) continue;
    const rank = Number(sq[1]);
    const onMyHalf = me === "w" ? rank <= 4 : rank >= 5;
    if (onMyHalf) intruders.push(sq);
  }
  if (intruders.length === 0) return null;
  const list = intruders.join(", ");
  return {
    square: intruders[0],
    msg: { key: "suggest.intruders", params: { count: intruders.length, list } },
  };
}

export type CoachReport = {
  phase: GamePhase;
  /** `id` indexes capablanca.q1..q3 for the question text. */
  questions: { id: "q1" | "q2" | "q3"; answer: CoachMsg[]; ok: boolean }[];
  rules: Rule[];
};

/** The full three-question loop, answered for the current position. */
export function coachReport(chess: Chess): CoachReport {
  const phase = detectPhase(chess);
  const threats = findThreats(chess);
  const least = leastActivePiece(chess);
  const intruders = enemiesOnMyHalf(chess);

  return {
    phase,
    rules: RULES_BY_PHASE[phase],
    questions: [
      {
        id: "q1",
        answer: threats.length ? threats.map((t) => t.msg) : [{ key: "answer.noThreat" }],
        ok: threats.length === 0,
      },
      {
        id: "q2",
        answer: [least ? least.msg : { key: "answer.allActive" }],
        ok: !least,
      },
      {
        id: "q3",
        answer: [intruders ? intruders.msg : { key: "answer.halfClear" }],
        ok: !intruders,
      },
    ],
  };
}

/** Tag an engine-chosen move (UCI) with the Capablanca rule it best illustrates. */
export function ruleForMove(chess: Chess, uciMove: string): { rule: Rule; why: CoachMsg } | null {
  if (!uciMove || uciMove.length < 4) return null;
  const from = uciMove.slice(0, 2) as Square;
  const to = uciMove.slice(2, 4) as Square;
  const piece = chess.get(from);
  if (!piece) return null;
  const phase = detectPhase(chess);
  const rules = RULES_BY_PHASE[phase];
  const byId = (id: string) => rules.find((r) => r.id === id) ?? rules[0];
  const isCapture = !!chess.get(to);

  // Castling (king two squares).
  if (piece.type === "k" && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2) {
    return { rule: byId("O-4"), why: { key: "why.castle" } };
  }
  if (phase === "opening") {
    const home = (HOME[piece.color][piece.type] ?? []).includes(from);
    if (home) return { rule: byId("O-1"), why: { key: "why.develop", params: { piece: NAME[piece.type] } } };
    if (isCapture) return { rule: byId("O-3"), why: { key: "why.threatMove" } };
    return { rule: byId("O-1"), why: { key: "why.keepDeveloping" } };
  }
  if (phase === "endgame") {
    if (piece.type === "k") return { rule: byId("E-1"), why: { key: "why.kingCentre" } };
    if (isCapture) return { rule: byId("E-2"), why: { key: "why.winMaterial" } };
    return { rule: byId("E-3"), why: { key: "why.passedPawns" } };
  }
  // middlegame
  if (isCapture) return { rule: byId("M-2"), why: { key: "why.answerThreat" } };
  return { rule: byId("M-1"), why: { key: "why.improve", params: { piece: NAME[piece.type] } } };
}
