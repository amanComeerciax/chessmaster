import { tiltHeadline, timesWord } from "@/lib/tiltHeadline";

describe("tiltHeadline", () => {
  it("stop verdict: bad at 2x or more, warn below", () => {
    expect(tiltHeadline({ tilt_verdict: "stop", stop_after: 2, multiplier: 2.1 })).toEqual({
      kind: "stop", tone: "bad", stopAfter: 2, times: "two",
    });
    expect(tiltHeadline({ tilt_verdict: "stop", stop_after: 1, multiplier: 1.6 })).toMatchObject({
      tone: "warn", stopAfter: 1, times: "onehalf",
    });
    expect(tiltHeadline({ tilt_verdict: "stop", stop_after: 3, multiplier: 3 })).toMatchObject({
      tone: "bad", stopAfter: 3, times: "three",
    });
  });
  it("rounds to the nearest half and caps at three", () => {
    expect(timesWord(2.3)).toBe("twohalf");
    expect(timesWord(2.2)).toBe("two");
    expect(timesWord(1.2)).toBe("onehalf");
    expect(timesWord(9)).toBe("three");
    expect(timesWord(null)).toBe("onehalf");
  });
  it("no_effect is good; not_enough and stop without a rule are neutral", () => {
    expect(tiltHeadline({ tilt_verdict: "no_effect" })).toEqual({ kind: "noEffect", tone: "good" });
    expect(tiltHeadline({ tilt_verdict: "not_enough" })).toEqual({ kind: "notEnough", tone: "neutral" });
    expect(tiltHeadline({ tilt_verdict: "stop", stop_after: null })).toMatchObject({ kind: "notEnough" });
    expect(tiltHeadline({})).toMatchObject({ kind: "notEnough" });
  });
});
