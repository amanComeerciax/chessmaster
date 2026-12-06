"use client";

import { useTranslations } from "next-intl";
import type { CoachMsg } from "./coach";

/** Renders coach.ts messages in the app language (piece names via `pieces`). */
export function useCoachText() {
  const t = useTranslations("coach");
  const tp = useTranslations("pieces");
  return (msg: CoachMsg): string => {
    const params = { ...(msg.params ?? {}) };
    if (typeof params.piece === "string") {
      params.piece = (tp as unknown as (k: string) => string)(params.piece);
    }
    return (t as unknown as (k: string, v?: Record<string, string | number>) => string)(msg.key, params);
  };
}
