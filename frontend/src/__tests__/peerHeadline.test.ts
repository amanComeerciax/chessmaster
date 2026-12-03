import { peerHeadline } from "@/lib/peerHeadline";
import type { PeerBlock, PeerRow, PeerVerdict } from "@/lib/types";

const row = (key: string, verdict: PeerVerdict): PeerRow => ({
  key,
  higher_is_better: key === "win_rate",
  your_value: verdict === "not_enough" ? null : 10,
  peer_value: 10,
  score: verdict === "not_enough" ? null : 0,
  verdict,
});

const peer = (over: Partial<PeerBlock> = {}): PeerBlock => ({
  band: "1000-1200",
  band_low: 1000,
  band_high: 1200,
  rating: 1100,
  games: 30,
  analyzed_games: 30,
  source: "estimate",
  rows: [row("opening", "ahead"), row("endgame", "behind")],
  edge: ["opening"],
  gap: ["endgame"],
  ...over,
});

describe("peerHeadline", () => {
  it("null or undefined peer is noData", () => {
    expect(peerHeadline(null)).toMatchObject({ kind: "noData", tone: "neutral", key: "noData" });
    expect(peerHeadline(undefined).kind).toBe("noData");
  });

  it("all rows not_enough is notEnough", () => {
    const p = peer({ rows: [row("opening", "not_enough"), row("win_rate", "not_enough")], edge: [], gap: [] });
    expect(peerHeadline(p)).toMatchObject({ kind: "notEnough", tone: "neutral", params: {} });
  });

  it("edge and gap is mixed with the first of each", () => {
    const p = peer({ edge: ["blunder_rate", "opening"], gap: ["endgame", "win_rate"] });
    expect(peerHeadline(p)).toEqual({
      kind: "mixed",
      tone: "neutral",
      key: "mixed",
      params: { edge: "blunder_rate", gap: "endgame" },
    });
  });

  it("only edges is allAhead (good)", () => {
    const p = peer({ rows: [row("opening", "ahead"), row("endgame", "same")], gap: [] });
    expect(peerHeadline(p)).toMatchObject({ kind: "allAhead", tone: "good", params: { edge: "opening" } });
  });

  it("only gaps is allBehind (warn)", () => {
    const p = peer({ rows: [row("opening", "same"), row("endgame", "behind")], edge: [] });
    expect(peerHeadline(p)).toMatchObject({ kind: "allBehind", tone: "warn", params: { gap: "endgame" } });
  });

  it("neither is same", () => {
    const p = peer({ rows: [row("opening", "same"), row("endgame", "same")], edge: [], gap: [] });
    expect(peerHeadline(p)).toMatchObject({ kind: "same", tone: "neutral", params: {} });
  });

  it("a not_enough row next to a real verdict is not notEnough", () => {
    const p = peer({ rows: [row("opening", "not_enough"), row("endgame", "behind")], edge: [], gap: ["endgame"] });
    expect(peerHeadline(p).kind).toBe("allBehind");
  });
});
