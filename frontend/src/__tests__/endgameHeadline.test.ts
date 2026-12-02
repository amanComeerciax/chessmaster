import { endgameHeadline, gradeWord } from "@/lib/endgameHeadline";

describe("endgameHeadline", () => {
  it("is none when there were no clearly winning endgames", () => {
    expect(endgameHeadline({ won: 0, total: 0 })).toEqual({ kind: "none", tone: "warn" });
    expect(endgameHeadline(null).kind).toBe("none");
  });
  it("tones: good >= 75%, warn >= 50%, bad below", () => {
    expect(endgameHeadline({ won: 3, total: 4 })).toMatchObject({ tone: "good", won: 3, total: 4 });
    expect(endgameHeadline({ won: 2, total: 4 })).toMatchObject({ tone: "warn" });
    expect(endgameHeadline({ won: 6, total: 10 })).toMatchObject({ tone: "warn" });
    expect(endgameHeadline({ won: 49, total: 100 })).toMatchObject({ tone: "bad" });
    expect(endgameHeadline({ won: 0, total: 5 })).toMatchObject({ tone: "bad" });
  });
  it("clamps won to total", () => {
    expect(endgameHeadline({ won: 9, total: 4 })).toMatchObject({ won: 4, tone: "good" });
  });
  it("gradeWord has three grades", () => {
    expect(gradeWord(0.75)).toBe("good");
    expect(gradeWord(0.6)).toBe("ok");
    expect(gradeWord(0.5)).toBe("ok");
    expect(gradeWord(0.2)).toBe("needsWork");
  });
});

import { endgameTypeId, typeCards } from "@/lib/endgameHeadline";

describe("types", () => {
  it("maps backend labels to ids", () => {
    expect(endgameTypeId("Rook Endgame")).toBe("rook");
    expect(endgameTypeId("King + Pawn")).toBe("pawn");
    expect(endgameTypeId("Bishop vs Knight")).toBe("minor");
    expect(endgameTypeId("Rook + Minor Piece")).toBe("mixed");
    expect(endgameTypeId("Something New")).toBe("other");
  });
  it("merges rows sharing an id and withholds the grade under 3 winning endgames", () => {
    const row = (type: string, games: number, had: number, conv: number) => ({
      type, games, had_advantage: had, converted: conv, failed: had - conv,
      conversion_rate: null, avg_cpl: 40, total_blunders: 1,
    });
    const cards = typeCards([row("Bishop Endgame", 3, 2, 1), row("Knight Endgame", 4, 2, 2), row("Rook Endgame", 2, 2, 0)]);
    expect(cards[0]).toMatchObject({ id: "minor", games: 7, hadAdvantage: 4, converted: 3, grade: "good", blunders: 2 });
    expect(cards[1]).toMatchObject({ id: "rook", grade: null });
  });
});
