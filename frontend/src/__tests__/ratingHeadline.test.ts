import { ratingHeadline } from "@/lib/ratingHeadline";
import type { RatingOutlook } from "@/lib/types";

const outlook = (over: Partial<RatingOutlook> = {}): RatingOutlook => ({
  pool: { platform: "chesscom", time_class: "rapid" },
  games: 60,
  days: 120,
  current_rating: 1150,
  rate_per_month: 20,
  rate_low: 10,
  rate_high: 30,
  verdict: "on_track",
  stale: false,
  next_milestone: {
    target_rating: 1200,
    projected_date: "2027-03-02",
    date_early: "2027-02-01",
    date_late: "2027-05-01",
  },
  history: [],
  projection: [],
  monthly: [],
  recent_win_rate: null,
  ...over,
});

describe("ratingHeadline", () => {
  it("no outlook: noGames", () => {
    expect(ratingHeadline(null)).toMatchObject({ kind: "noGames", tone: "neutral", key: "noGames" });
    expect(ratingHeadline(undefined).kind).toBe("noGames");
  });

  it("stale beats every verdict and carries the pool", () => {
    const h = ratingHeadline(outlook({ stale: true, verdict: "on_track" }));
    expect(h).toMatchObject({ kind: "stale", tone: "neutral" });
    expect(h.params.pool).toEqual({ platform: "chesscom", time_class: "rapid" });
    expect(h.params.target).toBeUndefined();
  });

  it("not_enough", () => {
    const h = ratingHeadline(outlook({ verdict: "not_enough", next_milestone: null }));
    expect(h).toMatchObject({ kind: "notEnough", tone: "neutral" });
  });

  it("on track with a milestone passes target and the date range", () => {
    const h = ratingHeadline(outlook());
    expect(h).toMatchObject({ kind: "onTrack", tone: "good", key: "onTrack" });
    expect(h.params).toMatchObject({
      target: 1200,
      projectedDate: "2027-03-02",
      dateEarly: "2027-02-01",
      dateLate: "2027-05-01",
    });
  });

  it("on track with an open late end keeps late null", () => {
    const base = outlook().next_milestone!;
    const h = ratingHeadline(outlook({ next_milestone: { ...base, date_late: null } }));
    expect(h.kind).toBe("onTrack");
    expect(h.params.dateLate).toBeNull();
  });

  it("on track without a milestone (over a year away): rising, no date", () => {
    const h = ratingHeadline(outlook({ next_milestone: null }));
    expect(h).toMatchObject({ kind: "onTrackFar", tone: "good" });
    expect(h.params.projectedDate).toBeUndefined();
  });

  it("flat and falling", () => {
    expect(ratingHeadline(outlook({ verdict: "flat", next_milestone: null }))).toMatchObject({
      kind: "flat",
      tone: "neutral",
    });
    expect(ratingHeadline(outlook({ verdict: "falling", next_milestone: null }))).toMatchObject({
      kind: "falling",
      tone: "warn",
    });
  });
});
