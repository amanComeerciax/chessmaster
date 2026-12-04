import { dominantPhase, puzzlesHref } from "@/lib/nextStep";

describe("dominantPhase", () => {
  it("returns the phase with a strict majority", () => {
    expect(dominantPhase([{ game_phase: "endgame" }, { game_phase: "endgame" }, { game_phase: "opening" }])).toBe("endgame");
  });
  it("returns null when nothing clearly leads or phases are unknown", () => {
    expect(dominantPhase([{ game_phase: "endgame" }, { game_phase: "opening" }])).toBeNull();
    expect(dominantPhase([{ game_phase: null }, {}])).toBeNull();
    expect(dominantPhase([])).toBeNull();
  });
  it("builds a phase-filtered puzzles link", () => {
    expect(puzzlesHref({ phase: "endgame" })).toBe("/puzzles?phase=endgame");
  });
});
