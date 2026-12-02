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
