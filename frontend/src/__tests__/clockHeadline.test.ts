import { clockHeadline, clockZones, fmtClock } from "@/lib/clockHeadline";
import type { MistakeOut, TimeManagementProfile } from "@/lib/types";

function slow(seconds: number): MistakeOut {
  return {
    move_analysis_id: 1,
    game_id: "g",
    move_number: 5,
    player_color: "white",
    fen_before: "",
    move_uci: "e2e4",
    move_san: "e4",
    best_move_uci: null,
    best_move_san: null,
    refutation_uci: null,
    eval_before: 0,
    eval_after: 0,
    centipawn_loss: 3,
    classification: "good",
    game_phase: "opening",
    tactical_motifs: [],
    time_spent: seconds,
    time_remaining: 500,
    opponent: null,
    played_at: null,
  };
}

const zone = (moves: number, mistakes: number) => ({
  moves,
  mistakes,
  blunder_rate: moves ? (mistakes / moves) * 100 : 0,
  avg_cpl: 40,
});

function profile(over: Partial<TimeManagementProfile> = {}): TimeManagementProfile {
  return {
    time_per_move_by_phase: { opening: 5, middlegame: 8, endgame: 6 },
    time_vs_move_number: [],
    time_trouble_stats: {
      critical: zone(100, 3),
      low: zone(100, 3),
      normal: zone(300, 9),
      comfortable: zone(300, 9),
    },
    overthink_moves: [],
    underthink_blunders: [],
    rushed_mistakes: [],
    overthink_mistakes: [],
    rushed_share: { rushed: 1, total: 20 },
    avg_time_by_classification: {},
    time_class_breakdown: [],
    games_with_clock_data: 30,
    ...over,
  };
}

describe("clockHeadline", () => {
  it("is fine for missing or empty data", () => {
    expect(clockHeadline(null).kind).toBe("fine");
    expect(clockHeadline(undefined).kind).toBe("fine");
    expect(
      clockHeadline(
        profile({
          time_trouble_stats: {},
          time_per_move_by_phase: {},
          rushed_share: { rushed: 0, total: 0 },
        }),
      ),
    ).toEqual({ kind: "fine", tone: "good" });
  });

  it("is fine when nothing stands out", () => {
    expect(clockHeadline(profile())).toEqual({ kind: "fine", tone: "good" });
  });

  it("rush: 9 of 20 big mistakes under 5 seconds", () => {
    const h = clockHeadline(profile({ rushed_share: { rushed: 9, total: 20 } }));
    expect(h).toMatchObject({ kind: "rush", rushed: 9, total: 20, tone: "warn" });
  });

  it("rush needs at least 5 mistakes and 30%", () => {
    expect(clockHeadline(profile({ rushed_share: { rushed: 4, total: 4 } })).kind).toBe("fine");
    expect(clockHeadline(profile({ rushed_share: { rushed: 5, total: 20 } })).kind).toBe("fine");
    expect(clockHeadline(profile({ rushed_share: { rushed: 3, total: 5 } })).kind).toBe("rush");
  });

  it("rush with a very high share is bad", () => {
    const h = clockHeadline(profile({ rushed_share: { rushed: 18, total: 20 } }));
    expect(h.tone).toBe("bad");
  });

  it("runOut: big mistake every 5 moves vs every 33", () => {
    const h = clockHeadline(
      profile({
        time_trouble_stats: {
          critical: zone(50, 10),
          low: zone(80, 4),
          normal: zone(300, 9),
          comfortable: zone(300, 9),
        },
      }),
    );
    expect(h).toMatchObject({ kind: "runOut", everyN: 5, spareN: 33 });
  });

  it("runOut needs 20 critical moves, a 5% rate and 1.5x the calm rate", () => {
    const base = { low: zone(80, 4), normal: zone(300, 9), comfortable: zone(300, 9) };
    expect(clockHeadline(profile({ time_trouble_stats: { ...base, critical: zone(19, 10) } })).kind).toBe("fine");
    // 5% rate but only 1.0x the calm rate (3%) -> 1.67x passes, so use equal rate:
    expect(
      clockHeadline(
        profile({
          time_trouble_stats: {
            critical: zone(100, 3),
            low: zone(80, 4),
            normal: zone(100, 3),
            comfortable: zone(100, 3),
          },
        }),
      ).kind,
    ).toBe("fine");
    // High ratio but under 5% absolute rate.
    expect(
      clockHeadline(
        profile({
          time_trouble_stats: { critical: zone(100, 4), low: zone(80, 0), normal: zone(500, 2), comfortable: zone(500, 2) },
        }),
      ).kind,
    ).toBe("fine");
  });

  it("runOut with no mistakes when calm has spareN null and is bad", () => {
    const h = clockHeadline(
      profile({
        time_trouble_stats: { critical: zone(40, 8), low: zone(10, 0), normal: zone(200, 0), comfortable: zone(200, 0) },
      }),
    );
    expect(h).toMatchObject({ kind: "runOut", everyN: 5, spareN: null, tone: "bad" });
  });

  it("burnEarly: slow opening and 3+ slow-but-fine moves", () => {
    const h = clockHeadline(
      profile({
        time_per_move_by_phase: { opening: 16, middlegame: 8, endgame: 6 },
        overthink_mistakes: [slow(30), slow(42), slow(48)],
      }),
    );
    expect(h).toEqual({ kind: "burnEarly", tone: "warn", seconds: 40 });
  });

  it("burnEarly needs 3 moves and a 1.5x opening pace", () => {
    const phases = { opening: 16, middlegame: 8, endgame: 6 };
    expect(
      clockHeadline(profile({ time_per_move_by_phase: phases, overthink_mistakes: [slow(30), slow(30)] })).kind,
    ).toBe("fine");
    expect(
      clockHeadline(
        profile({
          time_per_move_by_phase: { opening: 11, middlegame: 8 },
          overthink_mistakes: [slow(30), slow(30), slow(30)],
        }),
      ).kind,
    ).toBe("fine");
  });

  it("burnEarly never claims fewer seconds than 15", () => {
    const h = clockHeadline(
      profile({
        time_per_move_by_phase: { opening: 20, middlegame: 8 },
        overthink_mistakes: [slow(16), slow(16), slow(16)],
      }),
    );
    expect(h).toMatchObject({ kind: "burnEarly", seconds: 15 });
  });

  it("the biggest severity ratio wins", () => {
    // rush ratio = 0.5/0.3 = 1.67 ; runOut ratio capped at 3 (no calm mistakes)
    const h = clockHeadline(
      profile({
        rushed_share: { rushed: 10, total: 20 },
        time_trouble_stats: { critical: zone(40, 8), low: zone(10, 0), normal: zone(200, 0), comfortable: zone(200, 0) },
      }),
    );
    expect(h.kind).toBe("runOut");
  });

  it("ties go to rush, then runOut, then burnEarly", () => {
    const rushAndBurn = profile({
      // both ratio exactly 1.0
      rushed_share: { rushed: 3, total: 10 },
      time_per_move_by_phase: { opening: 12, middlegame: 8 },
      overthink_mistakes: [slow(20), slow(20), slow(20)],
    });
    expect(clockHeadline(rushAndBurn).kind).toBe("rush");
    expect(clockHeadline({ ...rushAndBurn, rushed_share: { rushed: 0, total: 0 } }).kind).toBe("burnEarly");
  });
});

describe("clockZones", () => {
  it("merges normal and comfortable into plenty", () => {
    const z = clockZones(profile().time_trouble_stats);
    expect(z.plenty).toEqual({ moves: 600, mistakes: 18, everyN: 33 });
    expect(z.critical.everyN).toBe(33);
  });

  it("has everyN null when there are no big mistakes and tolerates empty input", () => {
    expect(clockZones({ low: zone(10, 0) }).low.everyN).toBeNull();
    expect(clockZones(undefined).critical).toEqual({ moves: 0, mistakes: 0, everyN: null });
  });
});

describe("fmtClock", () => {
  it("formats m:ss", () => {
    expect(fmtClock(250)).toBe("4:10");
    expect(fmtClock(59.6)).toBe("1:00");
    expect(fmtClock(5)).toBe("0:05");
    expect(fmtClock(-3)).toBe("0:00");
  });
});
