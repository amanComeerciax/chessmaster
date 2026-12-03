/**
 * Peer comparison page: plain-language answer against our own estimates, one
 * track per metric, edge and gap lists, honest source line. No CPL jargon, no
 * legacy backend English.
 */
import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/peer-comparison",
}));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/lib/api", () => ({ api: { getPeerComparison: jest.fn() } }));

import PeerComparisonPage from "@/app/(app)/peer-comparison/page";
import { api } from "@/lib/api";
import type { PeerBlock, PeerComparisonReport, PeerRow, PeerVerdict } from "@/lib/types";

const mock = api.getPeerComparison as jest.Mock;

const row = (key: string, verdict: PeerVerdict, your: number | null, peer: number, score: number | null): PeerRow => ({
  key,
  higher_is_better: key === "win_rate",
  your_value: your,
  peer_value: peer,
  score,
  verdict,
});

const peerBlock = (over: Partial<PeerBlock> = {}): PeerBlock => ({
  band: "1000-1200",
  band_low: 1000,
  band_high: 1200,
  rating: 1100,
  games: 40,
  analyzed_games: 30,
  source: "estimate",
  rows: [
    row("blunder_rate", "same", 8.5, 8.5, 0),
    row("opening", "ahead", 20, 35, 0.8),
    row("middlegame", "same", 65, 65, 0),
    row("endgame", "behind", 120, 80, -1),
    row("win_rate", "not_enough", null, 50, null),
  ],
  edge: ["opening"],
  gap: ["endgame"],
  ...over,
});

const report = (peer: PeerBlock | null, over: Partial<PeerComparisonReport> = {}): PeerComparisonReport => ({
  rating_band: "1000-1200",
  avg_rating: 1100,
  games_analyzed: 40,
  comparisons: [{ metric: "Opening CPL", key: "opening_cpl", higher_is_better: false, your_value: 1, peer_average: 2, difference_pct: 1, suffix: "", verdict: "better" }],
  strengths: ["LEGACY_STRENGTH"],
  weaknesses: ["LEGACY_WEAKNESS"],
  recommendations: ["LEGACY_RECOMMENDATION work on your CPL"],
  pool: { platform: "chesscom", time_class: "rapid" },
  peer,
  ...over,
});

const banned = (text: string) => {
  expect(text).not.toMatch(/CPL/);
  expect(text).not.toMatch(/centipawn/i);
  expect(text).not.toMatch(/\bcp\b/);
  expect(text).not.toMatch(/other players/i);
  expect(text).not.toMatch(/peers? average/i);
  expect(text).not.toContain("LEGACY_");
  expect(text).not.toContain("Rating Band");
};

beforeEach(() => mock.mockReset());

describe("PeerComparisonPage", () => {
  it("mixed: names the range and pool, source line, rows with words and markers", async () => {
    mock.mockResolvedValue(report(peerBlock()));
    const { container } = render(<PeerComparisonPage />);
    expect(
      await screen.findByText(
        "Next to our estimate for 1000–1200 players (Chess.com Rapid): your openings are stronger, but your endgames are weaker.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("source")).toHaveTextContent(
      "These are our own rough estimates for each rating range, not measured from real players.",
    );
    expect(within(screen.getByTestId("row-opening")).getByText("Ahead")).toBeInTheDocument();
    expect(within(screen.getByTestId("row-middlegame")).getByText("About the same")).toBeInTheDocument();
    expect(within(screen.getByTestId("row-endgame")).getByText("Behind")).toBeInTheDocument();
    expect(within(screen.getByTestId("row-win_rate")).getByText("Not enough games yet")).toBeInTheDocument();

    expect(screen.getByTestId("marker-opening")).toHaveAttribute("data-pos", "90");
    expect(screen.getByTestId("marker-middlegame")).toHaveAttribute("data-pos", "50");
    expect(screen.getByTestId("marker-endgame")).toHaveAttribute("data-pos", "0");
    expect(screen.queryByTestId("marker-win_rate")).not.toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Endgame: Behind, compared with our estimate for 1000–1200 players.",
      }),
    ).toBeInTheDocument();

    expect(within(screen.getByTestId("edge-list")).getByText("Opening")).toBeInTheDocument();
    const gap = screen.getByTestId("gap-list");
    expect(within(gap).getByText("Endgame")).toBeInTheDocument();
    expect(within(gap).getByRole("link", { name: /Practise endgame puzzles/ })).toHaveAttribute(
      "href",
      "/puzzles?phase=endgame",
    );
    expect(within(screen.getByTestId("edge-list")).queryByRole("link")).not.toBeInTheDocument();
    banned(container.textContent ?? "");
  });

  it("all ahead: no gap list, no sync link", async () => {
    mock.mockResolvedValue(
      report(peerBlock({
        rows: [row("opening", "ahead", 20, 35, 0.8), row("win_rate", "ahead", 70, 50, 0.8)],
        edge: ["win_rate", "opening"],
        gap: [],
      })),
    );
    const { container } = render(<PeerComparisonPage />);
    expect(
      await screen.findByText(
        "Next to our estimate for 1000–1200 players (Chess.com Rapid): you win more often, and you are not behind anywhere.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("gap-list")).not.toBeInTheDocument();
    expect(screen.getByTestId("edge-list")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Sync more games/ })).not.toBeInTheDocument();
    banned(container.textContent ?? "");
  });

  it("all rows not enough: honest answer, a single sync link, no markers", async () => {
    mock.mockResolvedValue(
      report(peerBlock({
        analyzed_games: 2,
        rows: ["blunder_rate", "opening", "middlegame", "endgame", "win_rate"].map((k) =>
          row(k, "not_enough", null, 10, null),
        ),
        edge: [],
        gap: [],
      })),
    );
    const { container } = render(<PeerComparisonPage />);
    expect(
      await screen.findByText(
        "We need more analyzed games in Chess.com Rapid before we can compare you with our estimate for 1000–1200 players.",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Sync more games/ })).toHaveLength(1);
    expect(screen.getAllByText("Not enough games yet").length).toBeGreaterThanOrEqual(5);
    expect(container.querySelector("[data-testid^='marker-']")).toBeNull();
    expect(screen.queryByTestId("edge-list")).not.toBeInTheDocument();
    expect(screen.queryByTestId("gap-list")).not.toBeInTheDocument();
    banned(container.textContent ?? "");
  });

  it("peer null: low-data state with one sync link and no legacy text", async () => {
    mock.mockResolvedValue(report(null, { pool: null, games_analyzed: 3 }));
    const { container } = render(<PeerComparisonPage />);
    expect(
      await screen.findByText("We need more games before we can compare you with players at your level."),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Sync more games/ })).toHaveLength(1);
    expect(screen.queryByTestId("source")).not.toBeInTheDocument();
    banned(container.textContent ?? "");
  });

  it("2000+ has no upper bound", async () => {
    mock.mockResolvedValue(report(peerBlock({ band: "2000+", band_low: 2000, band_high: null, rating: 2150 })));
    render(<PeerComparisonPage />);
    expect(await screen.findByText(/estimate for 2000\+ players \(Chess\.com Rapid\)/)).toBeInTheDocument();
    expect(screen.queryByText(/2000–/)).not.toBeInTheDocument();
  });

  it("load error shows a message and retry reloads", async () => {
    mock.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(report(peerBlock()));
    render(<PeerComparisonPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load your comparison.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/your openings are stronger/)).toBeInTheDocument();
    expect(mock).toHaveBeenCalledTimes(2);
  });

  it("numbers disclosure: plain units, pawns for phases, no jargon", async () => {
    mock.mockResolvedValue(report(peerBlock()));
    const { container } = render(<PeerComparisonPage />);
    await screen.findByTestId("source");
    fireEvent.click(screen.getByRole("button", { name: "Show numbers" }));
    const numbers = screen.getByTestId("numbers");
    expect(numbers).toHaveTextContent("You: 0.20 pawns. Our estimate: 0.35 pawns.");
    expect(numbers).toHaveTextContent("You: 8.5%. Our estimate: 8.5%.");
    expect(numbers).toHaveTextContent("Not enough games yet");
    expect(numbers).toHaveTextContent("40");
    expect(numbers).toHaveTextContent("30");
    expect(numbers).toHaveTextContent("1100");
    banned(container.textContent ?? "");
  });
});
