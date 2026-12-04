/**
 * Weekly digest page: plain-language headline, week-over-week tiles, board
 * moments, opening bars and one goal. No CPL / centipawn / ECO / raw text.
 */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/digest",
}));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/insight/MoveBoard", () => ({
  __esModule: true,
  default: ({ ariaLabel }: { ariaLabel: string }) => <div data-testid="move-board" aria-label={ariaLabel} />,
}));
jest.mock("@/components/insight/MistakeCard", () => ({
  __esModule: true,
  default: ({ defaultMode }: { defaultMode?: string }) => <div data-testid="mistake-card" data-mode={defaultMode} />,
}));
jest.mock("@/lib/api", () => ({ api: { getDigest: jest.fn() } }));

import DigestPage from "@/app/(app)/digest/page";
import { api } from "@/lib/api";
import type { DigestReport, MistakeOut } from "@/lib/types";

const move = (over: Partial<MistakeOut> = {}): MistakeOut => ({
  move_analysis_id: 1,
  game_id: "g1",
  move_number: 14,
  player_color: "white",
  fen_before: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  move_uci: "e2e4",
  move_san: "e4",
  best_move_uci: "d2d4",
  best_move_san: "d4",
  refutation_uci: null,
  eval_before: 20,
  eval_after: -300,
  centipawn_loss: 320,
  classification: "great",
  game_phase: "middlegame",
  tactical_motifs: ["fork"],
  time_spent: null,
  time_remaining: null,
  opponent: "rival",
  played_at: "2026-11-30T10:00:00Z",
  ...over,
});

function report(over: Partial<DigestReport> = {}): DigestReport {
  return {
    period_days: 7,
    period_start: "2026-11-26",
    period_end: "2026-12-03",
    summary: { total_games: 10, wins: 6, losses: 3, draws: 1, win_rate: 60, rating_start: 1500, rating_end: 1530, rating_change: 30 },
    openings: [
      { eco: "B01", name: "Scandinavian Defense", games: 4, wins: 3, losses: 1, draws: 0 },
      { eco: "C50", name: "Italian Game", games: 3, wins: 1, losses: 1, draws: 1 },
    ],
    accuracy: {
      avg_cpl: 31,
      blunders: 4,
      mistakes: 7,
      missed_tactics: 2,
      accuracy: 78.4,
      accuracy_games: 8,
      analyzed_games: 8,
      big_mistakes: 6,
      big_mistakes_per_game: 0.8,
    },
    improvement: {
      has_comparison: true,
      win_rate_change: 10,
      cpl_change: -4,
      games_change: 2,
      prev_win_rate: 50,
      prev_avg_cpl: 35,
      prev_wins: 3,
      wins_change: 3,
      prev_accuracy: 74,
      accuracy_change: 4.4,
      prev_big_mistakes_per_game: 1.4,
      big_mistakes_per_game_change: -0.6,
    },
    highlights: [{ type: "best_win", game_id: "g9", description: "SECRET_HIGHLIGHT_TEXT beat a 1700" }],
    mistake: move({ classification: "blunder" }),
    best: move({ move_san: "Nf3", classification: "great" }),
    digest_text: "Weekly Chess Digest\nAverage CPL: 31",
    ...over,
  };
}

const forbidden = (text: string) => {
  expect(text).not.toMatch(/CPL/);
  expect(text).not.toMatch(/centipawn/i);
  expect(text).not.toMatch(/\bcp\b/);
  expect(text).not.toMatch(/\b[A-E]\d{2}\b/);
  expect(text).not.toContain("Weekly Chess Digest");
  expect(text).not.toContain("SECRET_HIGHLIGHT_TEXT");
};

describe("DigestPage", () => {
  it("better week: headline, tiles, boards, opening bars and goal", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(report());
    const { container } = render(<DigestPage />);
    expect(await screen.findByText("A better week: you won more and you played more accurately.")).toBeInTheDocument();

    expect(screen.getByTestId("tile-wins")).toHaveTextContent("6");
    expect(screen.getByTestId("tile-wins")).toHaveTextContent("3 more than last week");
    expect(screen.getByTestId("tile-accuracy")).toHaveTextContent("78.4");
    expect(screen.getByTestId("tile-accuracy")).toHaveTextContent("4 points higher than last week");
    expect(screen.getByTestId("tile-bigmistakes")).toHaveTextContent("0.8");
    expect(screen.getByTestId("tile-bigmistakes")).toHaveTextContent("0.6 fewer than last week");
    expect(screen.getByTestId("tile-bigmistakes")).toHaveTextContent("Better");

    expect(screen.getByTestId("best-section")).toHaveTextContent("You found Nf3, a great move.");
    expect(screen.getByTestId("move-board")).toBeInTheDocument();
    expect(screen.getByTestId("mistake-card")).toHaveAttribute("data-mode", "try");

    const rows = screen.getAllByTestId("opening-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Scandinavian Defense");
    expect(screen.getByRole("img", { name: /Scandinavian Defense: 3 won, 0 drawn, 1 lost/ })).toBeInTheDocument();

    expect(screen.getByTestId("goal-section")).toHaveTextContent("Practise fork puzzles");
    expect(screen.getByRole("link", { name: /Practise fork puzzles/ })).toHaveAttribute("href", "/puzzles?motif=fork");

    forbidden(container.textContent ?? "");
  });

  it("hides the board sections when there is no best move or mistake", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(
      report({
        best: null,
        mistake: null,
        improvement: { ...report().improvement, wins_change: -2, accuracy_change: -3, big_mistakes_per_game_change: 0.4 },
        accuracy: { ...report().accuracy, big_mistakes_per_game: 1.2 },
      }),
    );
    const { container } = render(<DigestPage />);
    expect(await screen.findByText(/A tougher week: you won fewer games and you played less accurately/)).toBeInTheDocument();
    expect(screen.queryByTestId("best-section")).not.toBeInTheDocument();
    expect(screen.queryByTestId("learn-section")).not.toBeInTheDocument();
    expect(screen.queryByTestId("move-board")).not.toBeInTheDocument();
    // 1.2 big mistakes per game: the goal is puzzle practice.
    expect(screen.getByTestId("goal-section")).toHaveTextContent("Practise puzzles like these");
    forbidden(container.textContent ?? "");
  });

  it("falls back to 'play more' when there is nothing to practise", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(
      report({ best: null, mistake: null, accuracy: { ...report().accuracy, big_mistakes_per_game: 0.3 } }),
    );
    render(<DigestPage />);
    await screen.findByTestId("goal-section");
    expect(screen.getByTestId("goal-section")).toHaveTextContent("Play and analyze more games");
  });

  it("no previous week: says so in words and does not claim a better week", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(report({ improvement: { has_comparison: false } as DigestReport["improvement"] }));
    render(<DigestPage />);
    expect(await screen.findByText("Not enough games yet to compare with last week.")).toBeInTheDocument();
    expect(screen.getByTestId("tile-wins")).toHaveTextContent("No games last week");
  });

  it("empty period shows the low-data state only", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(
      report({
        summary: { total_games: 0, wins: 0, losses: 0, draws: 0, win_rate: 0, rating_start: 0, rating_end: 0, rating_change: 0 },
        openings: [],
        highlights: [],
        mistake: null,
        best: null,
      }),
    );
    const { container } = render(<DigestPage />);
    expect(await screen.findByText("Nothing to show yet")).toBeInTheDocument();
    expect(screen.queryByTestId("tile-wins")).not.toBeInTheDocument();
    forbidden(container.textContent ?? "");
  });

  it("copy summary writes translated text and shows a copied state; survives no clipboard", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(report());
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<DigestPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Copy summary" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Copied"));
    const text = writeText.mock.calls[0][0] as string;
    expect(text).toContain("A better week");
    expect(text).toContain("Wins: 6 (3 more than last week)");
    expect(text).toContain("Most played opening: Scandinavian Defense, 4 games");
    forbidden(text);

    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Copy summary" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Could not copy"));
  });

  it("uses period wording, not week, when days is not 7", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(report({ period_days: 30 }));
    const { container } = render(<DigestPage />);
    await screen.findByText("A better week: you won more and you played more accurately.");
    fireEvent.change(screen.getByLabelText("Time period"), { target: { value: "30" } });
    expect(await screen.findByText("A better period: you won more and you played more accurately.")).toBeInTheDocument();
    expect(screen.getByText("How was this period?")).toBeInTheDocument();
    expect(screen.getByText("Digest")).toBeInTheDocument();
    expect(screen.getByTestId("tile-wins")).toHaveTextContent("3 more than the period before");
    expect(container.textContent ?? "").not.toMatch(/week/i);
  });

  it("shows a load error with retry instead of the no-games state", async () => {
    (api.getDigest as jest.Mock).mockRejectedValueOnce(new Error("boom")).mockResolvedValue(report());
    render(<DigestPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load your digest. Please try again.");
    expect(screen.queryByText(/No games/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("A better week: you won more and you played more accurately.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a successful report with 0 games still shows the low-data state, not an error", async () => {
    (api.getDigest as jest.Mock).mockResolvedValue(
      report({ summary: { ...report().summary, total_games: 0, wins: 0, losses: 0, draws: 0 } }),
    );
    render(<DigestPage />);
    await waitFor(() => expect(api.getDigest).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(screen.queryByTestId("tiles-section")).not.toBeInTheDocument();
  });
});
