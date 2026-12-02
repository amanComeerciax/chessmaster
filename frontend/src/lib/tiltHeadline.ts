// Headline for the losing-streak page: a personal stop rule. Pure (no React,
// no network). The backend decides the verdict; this maps it to tone + copy.

export type TiltTone = "good" | "warn" | "bad" | "neutral";
export type TiltTimes = "onehalf" | "two" | "twohalf" | "three";

export type TiltHeadline =
  | { kind: "stop"; tone: "warn" | "bad"; stopAfter: number; times: TiltTimes }
  | { kind: "noEffect"; tone: "good" }
  | { kind: "notEnough"; tone: "neutral" };

/** At or above this many times the usual big mistakes, the tone is "bad" rather than "warn". */
export const BAD_MULTIPLIER_MIN = 2;

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Rounds a multiplier to the nearest half and names it (floor 1.5, cap 3). */
export function timesWord(multiplier: number | null | undefined): TiltTimes {
  const half = Math.round(num(multiplier) * 2) / 2;
  if (half >= 3) return "three";
  if (half >= 2.5) return "twohalf";
  if (half >= 2) return "two";
  return "onehalf";
}

export function tiltHeadline(r: {
  tilt_verdict?: "stop" | "no_effect" | "not_enough";
  stop_after?: number | null;
  multiplier?: number | null;
}): TiltHeadline {
  if (r.tilt_verdict === "stop" && num(r.stop_after) >= 1) {
    const m = num(r.multiplier);
    return {
      kind: "stop",
      tone: m >= BAD_MULTIPLIER_MIN ? "bad" : "warn",
      stopAfter: Math.min(3, Math.round(num(r.stop_after))),
      times: timesWord(m),
    };
  }
  if (r.tilt_verdict === "no_effect") return { kind: "noEffect", tone: "good" };
  return { kind: "notEnough", tone: "neutral" };
}
