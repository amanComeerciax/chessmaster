import { describeMove, moveSentence, type PieceId } from "@/lib/moveWords";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const names: Record<PieceId, string> = {
  pawn: "pawn", knight: "knight", bishop: "bishop", rook: "rook", queen: "queen", king: "king",
};
const en: Record<string, string> = {
  normal: "Move your {piece} to {square}.",
  capture: "Take the {captured} on {square} with your {piece}.",
  castleShort: "Castle on the king's side.",
  castleLong: "Castle on the queen's side.",
  enPassant: "En passant to {square}.",
  promotion: "Pawn to {square} becomes a {promotion}.",
  promotionCapture: "Take the {captured} on {square}, becoming a {promotion}.",
  check: "This gives check.",
  mate: "This is checkmate.",
};
const t = (k: string, v?: Record<string, string | number>) => {
  let s = en[k];
  for (const [a, b] of Object.entries(v ?? {})) s = s.split(`{${a}}`).join(String(b));
  return s;
};
const say = (fen: string, uci: string) => {
  const d = describeMove(fen, uci);
  return d && moveSentence(d, t, (id) => names[id]);
};

describe("describeMove / moveSentence", () => {
  it("normal move", () => {
    expect(describeMove(START, "g1f3")).toMatchObject({ kind: "normal", piece: "knight", to: "f3", san: "Nf3" });
    expect(say(START, "g1f3")).toBe("Move your knight to f3.");
  });
  it("capture", () => {
    const fen = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    expect(say(fen, "e4d5")).toBe("Take the pawn on d5 with your pawn.");
  });
  it("castling both sides", () => {
    expect(say("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1g1")).toBe("Castle on the king's side.");
    expect(say("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1c1")).toBe("Castle on the queen's side.");
  });
  it("en passant", () => {
    const fen = "4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1";
    expect(describeMove(fen, "e5d6")?.kind).toBe("enPassant");
    expect(say(fen, "e5d6")).toBe("En passant to d6.");
  });
  it("promotion and promotion with capture", () => {
    expect(say("8/P3k3/8/8/8/8/8/4K3 w - - 0 1", "a7a8q")).toBe("Pawn to a8 becomes a queen.");
    expect(say("1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1", "a7b8n")).toBe("Take the rook on b8, becoming a knight.");
  });
  it("check and mate suffix", () => {
    expect(say("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1", "a1a8")).toBe("Move your rook to a8. This is checkmate.");
    expect(say("6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1", "a1a7")).toBe("Move your rook to a7.");
    expect(say("4k3/8/8/8/8/8/3K4/R7 w - - 0 1", "a1e1")).toBe("Move your rook to e1. This gives check.");
  });
  it("illegal or empty", () => {
    expect(describeMove(START, "e2e5")).toBeNull();
    expect(describeMove(START, "")).toBeNull();
    expect(describeMove("garbage", "e2e4")).toBeNull();
  });
});
