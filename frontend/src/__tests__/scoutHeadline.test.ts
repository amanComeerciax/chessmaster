import { scoutHeadline } from "@/lib/scoutHeadline";
import type { OpponentOpening, ScoutReport } from "@/lib/types";

const opening = (name: string, score: number | null, games = 4): OpponentOpening => ({
  eco: "C50",
  name,
  games: 6,
  wins: 3,
  losses: 2,
  draws: 1,
  frequency_pct: 60,
  sample_moves_san: ["e4", "e5", "Nf3"],
  your_record: { games, wins: 2, draws: 0, losses: 2, score_pct: score },
});

const report = (over: Partial<ScoutReport> = {}): ScoutReport => ({
  status: "ok",
  opponent: {
    username: "rival",
    platform: "chesscom",
    games_analyzed: 20,
    rating: 1200,
    white_win_rate: 50,
    black_win_rate: 50,
    favorite_time_class: "rapid",
  },
  opponent_white_openings: [opening("Italian Game", 60)],
  opponent_black_openings: [opening("Sicilian Defense", 30)],
  cross_reference: { your_record_vs_their_white_openings: [], your_record_vs_their_black_openings: [] },
  recommendations: [],
  first_moves: { white: [{ move: "e4", games: 8, pct: 80 }] },
  ...over,
});

describe("scoutHeadline", () => {
  it("no report and no_games are noGames", () => {
    expect(scoutHeadline(null).key).toBe("noGames");
    expect(scoutHeadline(report({ status: "no_games" })).kind).toBe("noGames");
    const empty = report();
    empty.opponent.games_analyzed = 0;
    expect(scoutHeadline(empty).kind).toBe("noGames");
  });

  it("unavailable", () => {
    expect(scoutHeadline(report({ status: "unavailable" })).kind).toBe("unavailable");
  });

  it("strong: first move and top White opening, good tone", () => {
    const h = scoutHeadline(report());
    expect(h).toMatchObject({
      kind: "ok",
      tone: "good",
      key: "openBoth",
      params: { firstMove: "e4", opening: "Italian Game", side: "strong" },
    });
  });

  it("weak gives warn tone; even and unknown are neutral", () => {
    expect(scoutHeadline(report({ opponent_white_openings: [opening("X", 40)] })).tone).toBe("warn");
    const even = scoutHeadline(report({ opponent_white_openings: [opening("X", 50)] }));
    expect(even.params.side).toBe("even");
    expect(even.tone).toBe("neutral");
    const few = scoutHeadline(report({ opponent_white_openings: [opening("X", 100, 2)] }));
    expect(few.params.side).toBe("unknown");
    const none = scoutHeadline(report({ opponent_white_openings: [opening("X", null, 0)] }));
    expect(none.params.side).toBe("unknown");
  });

  it("skips first move below 5 games", () => {
    const h = scoutHeadline(report({ first_moves: { white: [{ move: "e4", games: 4, pct: 80 }] } }));
    expect(h.key).toBe("openingWhite");
    expect(h.params.firstMove).toBeUndefined();
  });

  it("falls back to Black openings, then to openNone", () => {
    const b = scoutHeadline(report({ opponent_white_openings: [], first_moves: undefined }));
    expect(b.key).toBe("openingBlack");
    expect(b.params.opening).toBe("Sicilian Defense");
    expect(b.tone).toBe("warn");
    const n = scoutHeadline(
      report({ opponent_white_openings: [], opponent_black_openings: [], first_moves: undefined }),
    );
    expect(n.key).toBe("openNone");
    const m = scoutHeadline(
      report({ opponent_white_openings: [], opponent_black_openings: [] }),
    );
    expect(m.key).toBe("openMove");
  });

  it("openBoth only when the opening starts with the first move", () => {
    const h = scoutHeadline(
      report({
        first_moves: { white: [{ move: "d4", games: 9, pct: 90 }] },
      }),
    );
    expect(h.key).toBe("openMove");
    expect(h.tone).toBe("neutral");
    expect(h.params).toEqual({ firstMove: "d4" });
  });

  it("first move needs at least 50% of their games", () => {
    const h = scoutHeadline(report({ first_moves: { white: [{ move: "e4", games: 9, pct: 45 }] } }));
    expect(h.key).toBe("openingWhite");
    expect(h.params.firstMove).toBeUndefined();
  });
});
