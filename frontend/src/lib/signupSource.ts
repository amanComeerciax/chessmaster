export interface SignupSource {
  ref?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  landing?: string;
}

const COOKIE = "ci_src";
const MAX_AGE = 60 * 60 * 24 * 30;
const OWN_HOST = "chessmaster.cyou";

function isOwnHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === OWN_HOST ||
    h.endsWith("." + OWN_HOST) ||
    h === window.location.hostname.toLowerCase()
  );
}

function hasCookie(): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith(COOKIE + "="));
}

/** Record first-touch attribution once; never overwrites an existing cookie. */
export function captureSignupSource(): void {
  if (typeof document === "undefined" || hasCookie()) return;
  const src: SignupSource = {};
  try {
    if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host && !isOwnHost(host)) src.ref = host.slice(0, 255);
    }
  } catch {
    /* ignore bad referrer */
  }
  const q = new URLSearchParams(window.location.search);
  for (const k of ["utm_source", "utm_medium", "utm_campaign"] as const) {
    const v = q.get(k);
    if (v) src[k] = v.slice(0, 100);
  }
  src.landing = window.location.pathname.slice(0, 200);
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(src))}; max-age=${MAX_AGE}; path=/; SameSite=Lax`;
}

export function readSignupSource(): SignupSource | null {
  if (typeof document === "undefined") return null;
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(COOKIE + "="));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw.slice(COOKIE.length + 1)));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const out: SignupSource = {};
    for (const k of ["ref", "utm_source", "utm_medium", "utm_campaign", "landing"] as const) {
      if (typeof parsed[k] === "string") out[k] = parsed[k];
    }
    return Object.keys(out).length ? out : null;
  } catch {
    return null;
  }
}

/** GA4 `sign_up` conversion — a no-op when gtag isn't loaded (no GA id, SSR, blocked). */
export function trackSignUp(): void {
  try {
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    w.gtag?.("event", "sign_up", { method: "email" });
  } catch {
    /* analytics must never break signup */
  }
}
