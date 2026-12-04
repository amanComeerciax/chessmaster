import { digestHeadline } from "@/lib/digestHeadline";

const imp = (wins: number | null, acc: number | null, bm: number | null) => ({
  summary: { total_games: 10 },
  improvement: {
    has_comparison: true,
    wins_change: wins,
    accuracy_change: acc,
    big_mistakes_per_game_change: bm,
  },
});

describe("digestHeadline", () => {
  it("better: more good than bad, names the parts that moved (max two)", () => {
    const h = digestHeadline(imp(3, 0.2, -0.5));
    expect(h).toMatchObject({ kind: "better", tone: "good", parts: ["wins", "bigMistakes"] });
    const all = digestHeadline(imp(2, 4, -1));
    expect(all.kind).toBe("better");
    expect(all.parts).toEqual(["wins", "accuracy"]);
  });

  it("worse: more bad than good, names the parts that got worse", () => {
    const h = digestHeadline(imp(-2, -3, 0.1));
    expect(h).toMatchObject({ kind: "worse", tone: "warn", parts: ["wins", "accuracy"] });
    expect(digestHeadline(imp(0, 0, 0.6))).toMatchObject({ kind: "worse", parts: ["bigMistakes"] });
  });

  it("same: balanced, or everything inside the flat band", () => {
    expect(digestHeadline(imp(2, -2, 0)).kind).toBe("same");
    const flat = digestHeadline(imp(0, 0.9, -0.19));
    expect(flat).toMatchObject({ kind: "same", tone: "neutral", parts: [] });
    expect(flat.tiles.accuracy.direction).toBe("flat");
    expect(flat.tiles.bigMistakes.direction).toBe("flat");
  });

  it("applies the thresholds at the boundary", () => {
    expect(digestHeadline(imp(0, 1.0, 0)).tiles.accuracy).toMatchObject({ direction: "up", good: true });
    expect(digestHeadline(imp(0, -1.0, 0)).tiles.accuracy).toMatchObject({ direction: "down", good: false });
    expect(digestHeadline(imp(0, 0, -0.2)).tiles.bigMistakes).toMatchObject({ direction: "down", good: true });
    expect(digestHeadline(imp(0, 0, 0.2)).tiles.bigMistakes).toMatchObject({ direction: "up", good: false });
  });

  it("ignores null deltas", () => {
    const h = digestHeadline(imp(1, null, null));
    expect(h.kind).toBe("better");
    expect(h.tiles.accuracy).toMatchObject({ direction: "none", good: null });
    expect(digestHeadline(imp(0, null, null)).kind).toBe("same");
  });

  it("notEnough: no games, all deltas null, or no comparison", () => {
    expect(digestHeadline({ ...imp(3, 3, -1), summary: { total_games: 0 } }).kind).toBe("notEnough");
    expect(digestHeadline(imp(null, null, null)).kind).toBe("notEnough");
    expect(digestHeadline({ summary: { total_games: 5 }, improvement: { has_comparison: false } }).kind).toBe(
      "notEnough",
    );
    expect(digestHeadline({}).kind).toBe("notEnough");
  });

  it("tiles know which direction is good", () => {
    const h = digestHeadline(imp(1, 2, -1));
    expect(h.tiles.wins.upIsGood).toBe(true);
    expect(h.tiles.bigMistakes.upIsGood).toBe(false);
    expect(h.tiles.bigMistakes).toMatchObject({ direction: "down", good: true });
  });
});
