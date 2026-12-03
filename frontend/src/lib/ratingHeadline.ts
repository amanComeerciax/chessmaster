// Headline for the rating predictor: one plain sentence about where the rating
// is heading, chosen from the backend outlook. Pure (no React, no network).
// The page turns `key` into words and formats the dates in the user's locale.

import type { RatingOutlook } from "@/lib/types";

export type RatingTone = "good" | "warn" | "neutral";
export type RatingKind =
  | "noGames"
  | "stale"
  | "notEnough"
  | "onTrack"
  | "onTrackFar"
  | "flat"
  | "falling";

export interface RatingHeadlineParams {
  pool: { platform: string; time_class: string } | null;
  /** Next hundred (on track with a milestone). */
  target?: number;
  /** ISO dates; late is null when the slow end of the range is out of reach. */
  projectedDate?: string;
  dateEarly?: string | null;
  dateLate?: string | null;
}

export interface RatingHeadline {
  kind: RatingKind;
  tone: RatingTone;
  /** Message key under `ratingPredictor.answer`. */
  key: RatingKind;
  params: RatingHeadlineParams;
}

export function ratingHeadline(outlook: RatingOutlook | null | undefined): RatingHeadline {
  if (!outlook) {
    return { kind: "noGames", tone: "neutral", key: "noGames", params: { pool: null } };
  }
  const pool = outlook.pool;
  const mk = (kind: RatingKind, tone: RatingTone, extra: Partial<RatingHeadlineParams> = {}): RatingHeadline => ({
    kind,
    tone,
    key: kind,
    params: { pool, ...extra },
  });

  // Stale wins over the verdict: an old pool never gets a forecast.
  if (outlook.stale) return mk("stale", "neutral");

  switch (outlook.verdict) {
    case "on_track": {
      const m = outlook.next_milestone;
      if (!m) return mk("onTrackFar", "good");
      return mk("onTrack", "good", {
        target: m.target_rating,
        projectedDate: m.projected_date,
        dateEarly: m.date_early,
        dateLate: m.date_late,
      });
    }
    case "falling":
      return mk("falling", "warn");
    case "flat":
      return mk("flat", "neutral");
    default:
      return mk("notEnough", "neutral");
  }
}
