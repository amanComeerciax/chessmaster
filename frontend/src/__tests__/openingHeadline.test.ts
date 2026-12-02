import {
  openingHeadline,
  openingScore,
  openingVerdict,
  MIN_GAMES,
  KEEP_MIN_SCORE,
  WORK_MAX_SCORE,
} from "@/lib/openingHeadline";

const row = (name: string, games: number, wins: number, draws: number) => ({
  name, games, wins, draws, losses: games - wins - draws,
});

describe("openingScore", () => {
  it("counts a draw as half a win", () => {
    expect(openingScore(row("a", 10, 4, 2))).toBeCloseTo(0.5);
    expect(openingScore(row("a", 0, 0, 0))).toBe(0);
  });
});

describe("openingVerdict", () => {
  it("is few below the minimum games", () => {
    expect(MIN_GAMES).toBe(5);
    expect(openingVerdict(row("a", 4, 4, 0))).toBe("few");
  });
  it("keep at >= 0.55, work below 0.45, neutral between", () => {
    expect(KEEP_MIN_SCORE).toBe(0.55);
    expect(WORK_MAX_SCORE).toBe(0.45);
    expect(openingVerdict(row("a", 20, 11, 0))).toBe("keep");
    expect(openingVerdict(row("a", 20, 10, 0))).toBe("neutral");
    expect(openingVerdict(row("a", 20, 9, 0))).toBe("neutral");
    expect(openingVerdict(row("a", 20, 8, 0))).toBe("work");
  });
});

describe("openingHeadline", () => {
  it("is none when no row has enough games", () => {
    expect(openingHeadline([row("a", 4, 4, 0)])).toEqual({ kind: "none" });
    expect(openingHeadline([])).toEqual({ kind: "none" });
  });
  it("ignores rows below the minimum", () => {
    const h = openingHeadline([row("tiny", 3, 3, 0), row("a", 10, 7, 0), row("b", 10, 2, 0)]);
    expect(h).toMatchObject({ kind: "both", best: { name: "a" }, worst: { name: "b" } });
  });
  it("only best when a single qualifying row", () => {
    expect(openingHeadline([row("a", 10, 7, 0)])).toMatchObject({ kind: "best", best: { name: "a" } });
  });
  it("only best when all scores are equal", () => {
    expect(openingHeadline([row("a", 10, 5, 0), row("b", 10, 5, 0)]).kind).toBe("best");
  });
  it("breaks ties by games and never returns the same row twice", () => {
    const h = openingHeadline([row("a", 10, 6, 0), row("b", 20, 12, 0), row("c", 10, 2, 0)]);
    expect(h).toMatchObject({ kind: "both", best: { name: "b" }, worst: { name: "c" } });
  });
});
