// Picks the ONE headline for the clock-use page. Pure (no React, no network).
// Each candidate gets a severity ratio (value / threshold, 1 = "just big enough
// to mention"); the biggest ratio wins and ties go to PRIORITY order.

import type { TimeManagementProfile, TimeTroubleZone } from "@/lib/types";

export type ClockTone = "bad" | "warn" | "good";

export type ClockHeadline =
  | { kind: "rush"; tone: ClockTone; rushed: number; total: number }
  | { kind: "runOut"; tone: ClockTone; everyN: number; spareN: number | null }
  | { kind: "burnEarly"; tone: ClockTone; seconds: number }
  | { kind: "fine"; tone: "good" };

// --- thresholds ---
/** "Rush" needs at least this many big mistakes with a known clock... */
export const RUSH_TOTAL_MIN = 5;
/** ...and at least this share of them played in under 5 seconds. */
export const RUSH_SHARE_MIN = 0.3;
/** "Run out of time" needs at least this many moves played with under 30s left... */
export const CRITICAL_MOVES_MIN = 20;
/** ...a big-mistake rate at least this many times the rate with time to spare... */
export const RUN_OUT_RATIO_MIN = 1.5;
/** ...and at least this big-mistake rate (0.05 = 5%) so tiny rates do not count. */
export const RUN_OUT_RATE_MIN = 0.05;
/** "Burn early" needs at least this many slow-but-fine opening moves... */
export const OVERTHINK_COUNT_MIN = 3;
/** ...and opening seconds-per-move at least this many times the middlegame's. */
export const OPENING_VS_MIDDLE_MIN = 1.5;
/** Severity is capped so one huge number cannot hide every other finding. */
export const RATIO_CAP = 3;
/** Ratio at or above which the tone is "bad" rather than "warn". */
export const BAD_RATIO = 2;

/** Tie-break order (first wins), matching the spec list. */
const PRIORITY = ["rush", "runOut", "burnEarly"] as const;

type Candidate = { ratio: number; headline: ClockHeadline };

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const cap = (r: number) => Math.min(RATIO_CAP, r);
const toneFor = (ratio: number): ClockTone => (ratio >= BAD_RATIO ? "bad" : "warn");

export interface ZoneSummary {
  moves: number;
  mistakes: number;
  /** "1 big mistake in N moves": N, or null when there were no big mistakes. */
  everyN: number | null;
}

function summarize(zones: (TimeTroubleZone | undefined)[]): ZoneSummary {
  let moves = 0;
  let mistakes = 0;
  for (const z of zones) {
    moves += num(z?.moves);
    mistakes += num(z?.mistakes);
  }
  return { moves, mistakes, everyN: mistakes > 0 && moves > 0 ? Math.max(1, Math.round(moves / mistakes)) : null };
}

/** The three user-facing clock zones (normal + comfortable merged into "plenty"). */
export function clockZones(stats: TimeManagementProfile["time_trouble_stats"] | null | undefined) {
  const s = stats ?? {};
  return {
    plenty: summarize([s.normal, s.comfortable]),
    low: summarize([s.low]),
    critical: summarize([s.critical]),
  };
}

function rushCandidate(d: TimeManagementProfile): Candidate | null {
  const rushed = num(d.rushed_share?.rushed);
  const total = num(d.rushed_share?.total);
  if (total < RUSH_TOTAL_MIN || total <= 0) return null;
  const share = rushed / total;
  if (share < RUSH_SHARE_MIN) return null;
  const ratio = cap(share / RUSH_SHARE_MIN);
  return { ratio, headline: { kind: "rush", tone: toneFor(ratio), rushed, total } };
}

function runOutCandidate(d: TimeManagementProfile): Candidate | null {
  const z = clockZones(d.time_trouble_stats);
  if (z.critical.moves < CRITICAL_MOVES_MIN || z.critical.mistakes <= 0) return null;
  const critRate = z.critical.mistakes / z.critical.moves;
  if (critRate < RUN_OUT_RATE_MIN) return null;
  const spareMoves = z.plenty.moves;
  const spareRate = spareMoves > 0 ? z.plenty.mistakes / spareMoves : 0;
  // No mistakes with time to spare: the real multiple is unknown, treat as max.
  const multiple = spareRate > 0 ? critRate / spareRate : RATIO_CAP * RUN_OUT_RATIO_MIN;
  if (multiple < RUN_OUT_RATIO_MIN) return null;
  const ratio = cap(multiple / RUN_OUT_RATIO_MIN);
  return {
    ratio,
    headline: {
      kind: "runOut",
      tone: toneFor(ratio),
      everyN: z.critical.everyN ?? 1,
      spareN: z.plenty.everyN,
    },
  };
}

function burnEarlyCandidate(d: TimeManagementProfile): Candidate | null {
  const slow = d.overthink_mistakes ?? [];
  if (slow.length < OVERTHINK_COUNT_MIN) return null;
  const opening = num(d.time_per_move_by_phase?.opening);
  const middle = num(d.time_per_move_by_phase?.middlegame);
  if (opening <= 0 || middle <= 0) return null;
  const multiple = opening / middle;
  if (multiple < OPENING_VS_MIDDLE_MIN) return null;
  const ratio = cap(multiple / OPENING_VS_MIDDLE_MIN);
  const avg = slow.reduce((s, m) => s + num(m.time_spent), 0) / slow.length;
  // "over N seconds": round DOWN to a multiple of 5 so the claim stays true.
  const seconds = Math.max(15, Math.floor(avg / 5) * 5);
  return { ratio, headline: { kind: "burnEarly", tone: toneFor(ratio), seconds } };
}

/** The single biggest clock leak, or `{kind: "fine"}` when nothing stands out. */
export function clockHeadline(d: TimeManagementProfile | null | undefined): ClockHeadline {
  if (!d) return { kind: "fine", tone: "good" };
  const found: Record<(typeof PRIORITY)[number], Candidate | null> = {
    rush: rushCandidate(d),
    runOut: runOutCandidate(d),
    burnEarly: burnEarlyCandidate(d),
  };
  let best: Candidate | null = null;
  for (const k of PRIORITY) {
    const c = found[k];
    if (c && (!best || c.ratio > best.ratio)) best = c; // strict > keeps priority on ties
  }
  return best ? best.headline : { kind: "fine", tone: "good" };
}

/** 250 seconds -> "4:10". */
export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
