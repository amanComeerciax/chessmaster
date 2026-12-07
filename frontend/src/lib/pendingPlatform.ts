export type SupportedPlatform = "chesscom" | "lichess";

export interface PendingPlatformAccount {
  platform: SupportedPlatform;
  username: string;
}

const STORAGE_KEY = "chessint_pending_platform";

/** Save a quick-scan platform + username across signup/verification so it can be auto-linked on first verified session. */
export function savePendingPlatform(platform: string | null | undefined, username: string | null | undefined): void {
  if (typeof window === "undefined") return;
  const cleanUser = (username ?? "").trim();
  if ((platform !== "chesscom" && platform !== "lichess") || !cleanUser) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ platform, username: cleanUser } satisfies PendingPlatformAccount)
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

/** Read any pending quick-scan platform + username waiting to be linked to a newly signed-up user. */
export function readPendingPlatform(): PendingPlatformAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingPlatformAccount>;
    if (
      (parsed.platform === "chesscom" || parsed.platform === "lichess") &&
      typeof parsed.username === "string" &&
      parsed.username.trim().length > 0
    ) {
      return { platform: parsed.platform, username: parsed.username.trim() };
    }
  } catch {
    // Ignore malformed storage values
  }
  return null;
}

/** Clear stored pending quick-scan platform info after linking or user dismissal. */
export function clearPendingPlatform(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
