import type { OverviewStats } from "@/lib/types";

/** Rating change this month for the main series (same pick as the chart's default). */
export function monthRatingChange(
  history: OverviewStats["rating_history"],
  now: Date = new Date(),
): { delta: number; platform: string; timeClass: string } | null {
  if (history.length === 0) return null;
  const platforms = [...new Set(history.map((h) => h.platform))].sort();
  const platform = platforms.includes("chesscom") ? "chesscom" : platforms[0];
  const classes = [...new Set(history.filter((h) => h.platform === platform).map((h) => h.time_class))];
  const timeClass = classes.includes("rapid") ? "rapid" : classes[0];
  const series = history
    .filter((h) => h.platform === platform && h.time_class === timeClass)
    .map((h) => ({ ...h, ts: new Date(h.date).getTime() }))
    .filter((h) => Number.isFinite(h.ts))
    .sort((a, b) => a.ts - b.ts);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const inMonth = series.filter((h) => h.ts >= monthStart);
  if (inMonth.length === 0) return null;
  const before = series.filter((h) => h.ts < monthStart);
  const base = before.length > 0 ? before[before.length - 1] : inMonth[0];
  return { delta: inMonth[inMonth.length - 1].rating - base.rating, platform, timeClass };
}
