import { gamesHeadline } from "@/lib/gamesHeadline";
import type { GameSummary } from "@/lib/types";

const g = (id: string, day: number, over: Partial<GameSummary> = {}): GameSummary => ({
  id,
  platform: "chesscom",
  player_color: "white",
  time_class: "rapid",
  result: "win",
  result_detail: null,
  player_rating: 1500,
  opponent_rating: 1500,
  opponent_name: `opp-${id}`,
  opening_eco: null,
  opening_name: null,
  num_moves: 30,
  played_at: `2025-06-${String(day).padStart(2, "0")}T12:00:00`,
  platform_accuracy: null,
  accuracy: null,
  accuracy_source: null,
  is_analyzed: false,
  review_flag: null,
  ...over,
});

describe("gamesHeadline", () => {
  it("is null for an empty page", () => {
    expect(gamesHeadline([])).toBeNull();
  });

  it("prefers the newest threw_win, even over a newer comeback", () => {
    const h = gamesHeadline([
      g("cb", 20, { review_flag: "comeback", is_analyzed: true }),
      g("old", 5, { review_flag: "threw_win", is_analyzed: true }),
      g("new", 10, { review_flag: "threw_win", is_analyzed: true }),
    ])!;
    expect(h.key).toBe("threwWin");
    expect(h.tone).toBe("warn");
    expect(h.game.id).toBe("new");
  });

  it("falls back to the newest comeback", () => {
    const h = gamesHeadline([
      g("a", 3, { review_flag: "comeback" }),
      g("b", 9, { review_flag: "comeback" }),
    ])!;
    expect(h).toMatchObject({ key: "comeback", tone: "good" });
    expect(h.game.id).toBe("b");
  });

  it("points to the newest analyzed game when nothing is flagged", () => {
    const h = gamesHeadline([
      g("raw", 20),
      g("done-old", 4, { is_analyzed: true }),
      g("done-new", 8, { is_analyzed: true }),
    ])!;
    expect(h).toMatchObject({ key: "newest", tone: "neutral" });
    expect(h.game.id).toBe("done-new");
  });

  it("asks to analyze the newest game when none is analyzed", () => {
    const h = gamesHeadline([g("a", 1), g("b", 12), g("c", 7)])!;
    expect(h.key).toBe("analyze");
    expect(h.game.id).toBe("b");
  });

  it("ignores an unparseable date instead of throwing", () => {
    const h = gamesHeadline([g("bad", 1, { played_at: "nope" }), g("ok", 2)])!;
    expect(h.game.id).toBe("ok");
  });
});
