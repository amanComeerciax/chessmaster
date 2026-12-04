// Plain-language description of a single chess move ("Move your knight to f3").
// Pure: takes a FEN and a UCI move, returns a structured description; the
// sentence is built from translated pieces via moveSentence().

import { Chess, type PieceSymbol } from "chess.js";

export type PieceId = "pawn" | "knight" | "bishop" | "rook" | "queen" | "king";

export type MoveKind =
  | "normal"
  | "capture"
  | "castleShort"
  | "castleLong"
  | "enPassant"
  | "promotion"
  | "promotionCapture";

export interface MoveDescription {
  kind: MoveKind;
  piece: PieceId;
  captured?: PieceId;
  promotion?: PieceId;
  from: string;
  to: string;
  san: string;
  check: boolean;
  mate: boolean;
}

const PIECE_ID: Record<PieceSymbol, PieceId> = {
  p: "pawn",
  n: "knight",
  b: "bishop",
  r: "rook",
  q: "queen",
  k: "king",
};

/** Describes `uci` played in `fen`. Returns null for an illegal / unparseable move. */
export function describeMove(fen: string, uci: string): MoveDescription | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promo = uci.slice(4, 5);
  try {
    const mv = new Chess(fen).move({
      from,
      to,
      ...(promo ? { promotion: promo as "q" | "r" | "b" | "n" } : {}),
    });
    if (!mv) return null;
    let kind: MoveKind = "normal";
    if (mv.flags.includes("k")) kind = "castleShort";
    else if (mv.flags.includes("q")) kind = "castleLong";
    else if (mv.flags.includes("e")) kind = "enPassant";
    else if (mv.promotion) kind = mv.captured ? "promotionCapture" : "promotion";
    else if (mv.captured) kind = "capture";
    return {
      kind,
      piece: PIECE_ID[mv.piece],
      captured: mv.captured ? PIECE_ID[mv.captured] : undefined,
      promotion: mv.promotion ? PIECE_ID[mv.promotion] : undefined,
      from,
      to,
      san: mv.san,
      check: mv.san.endsWith("+"),
      mate: mv.san.endsWith("#"),
    };
  } catch {
    return null;
  }
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

/**
 * Builds the sentence. `t` resolves keys under positionAnalyzer.move.*,
 * `piece` resolves a piece id to its translated name.
 */
export function moveSentence(
  d: MoveDescription,
  t: Translate,
  piece: (id: PieceId) => string,
): string {
  const values = {
    piece: piece(d.piece),
    captured: d.captured ? piece(d.captured) : "",
    promotion: d.promotion ? piece(d.promotion) : "",
    square: d.to,
  };
  const base = t(d.kind, values);
  if (d.mate) return `${base} ${t("mate")}`;
  if (d.check) return `${base} ${t("check")}`;
  return base;
}
