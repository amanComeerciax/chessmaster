// Headline for the peer comparison: one plain sentence set against our own
// rating-range estimate. Pure (no React, no network). The page turns `key` and
// the metric keys in `params` into words.

import type { PeerBlock } from "@/lib/types";

export type PeerTone = "good" | "warn" | "neutral";
export type PeerKind = "noData" | "notEnough" | "mixed" | "allAhead" | "allBehind" | "same";

export interface PeerHeadlineParams {
  /** Metric key of the biggest edge (peer.edge[0]). */
  edge?: string;
  /** Metric key of the biggest gap (peer.gap[0]). */
  gap?: string;
}

export interface PeerHeadline {
  kind: PeerKind;
  tone: PeerTone;
  /** Message key under `peerComparison.answer`. */
  key: PeerKind;
  params: PeerHeadlineParams;
}

export function peerHeadline(peer: PeerBlock | null | undefined): PeerHeadline {
  const mk = (kind: PeerKind, tone: PeerTone, params: PeerHeadlineParams = {}): PeerHeadline => ({
    kind,
    tone,
    key: kind,
    params,
  });

  if (!peer) return mk("noData", "neutral");
  if (peer.rows.every((r) => r.verdict === "not_enough")) return mk("notEnough", "neutral");

  const edge = peer.edge[0];
  const gap = peer.gap[0];
  if (edge && gap) return mk("mixed", "neutral", { edge, gap });
  if (edge) return mk("allAhead", "good", { edge });
  if (gap) return mk("allBehind", "warn", { gap });
  return mk("same", "neutral");
}
