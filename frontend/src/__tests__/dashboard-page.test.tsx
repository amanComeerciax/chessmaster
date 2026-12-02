/**
 * Dashboard: today's focus, mistake of the week, shortcuts with counts, FIDE
 * collapsed; degrades per section when the focus request fails.
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/",
}));
jest.mock("@/components/TeachingBoard", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/RatingChart", () => ({ __esModule: true, default: () => <div data-testid="rating-chart" /> }));
jest.mock("@/components/Landing", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/insight/MoveBoard", () => ({
  __esModule: true,
  default: (p: { ariaLabel: string }) => <div data-testid="move-board" aria-label={p.ariaLabel} />,
}));
jest.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
jest.mock("@/lib/api", () => ({ api: { getOverview: jest.fn(), getFocus: jest.fn() } }));

import Home from "@/app/(public)/[locale]/page";
import { api } from "@/lib/api";
import { monthRatingChange } from "@/lib/ratingChange";
import type { FocusOut, OverviewStats, MistakeOut } from "@/lib/types";

const mistake: MistakeOut = {
  move_analysis_id: 1, game_id: "g1", move_number: 4, player_color: "white",
  fen_before: "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
  move_uci: "f3e5", move_san: "Nxe5", best_move_uci: "b1c3", best_move_san: "Nc3",
  refutation_uci: null, eval_before: 30, eval_after: -250, centipawn_loss: 280, classification: "blunder",
  game_phase: "opening", tactical_motifs: [], time_spent: null, time_remaining: null, opponent: "Magnus", played_at: null,
};

const now = new Date();
const iso = (d: number) => new Date(now.getFullYear(), now.getMonth(), d, 12).toISOString();
const prev = new Date(now.getFullYear(), now.getMonth() - 1, 20, 12).toISOString();

function overview(): OverviewStats {
  return {
    total_games: 40, wins: 22, losses: 15, draws: 3, platforms: { chesscom: 40 },
    avg_accuracy: 71, accuracy_games: 12,
    rating_history: [
      { date: prev, rating: 1100, platform: "chesscom", time_class: "rapid" },
      { date: iso(1), rating: 1123, platform: "chesscom", time_class: "rapid" },
    ],
    rating_estimates: [{ platform: "chesscom", time_class: "rapid", current_rating: 1123, fide_estimate: 1000 }],
  } as OverviewStats;
}

function focus(over: Partial<FocusOut> = {}): FocusOut {
  return {
    weakness: {
      phase_accuracy: { opening: 40, middlegame: 160, endgame: 50 },
      missed_tactics: {}, blunder_rate_normal: 0, blunder_rate_time_trouble: 0,
      white_stats: {}, black_stats: {}, endgame_conversion_rate: 0, games_analyzed: 20,
    } as FocusOut["weakness"],
    mistake, mistake_window_days: 7, puzzles_due: 6, games_analyzed: 20, latest_game_id: "abc123",
    ...over,
  };
}

function visibleText(): string {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[hidden]").forEach((n) => n.remove());
  return clone.textContent ?? "";
}

beforeEach(() => {
  (api.getOverview as jest.Mock).mockResolvedValue(overview());
  (api.getFocus as jest.Mock).mockResolvedValue(focus());
});

describe("Dashboard", () => {
  it("renders focus, mistake of the week, KPI, shortcuts and a collapsed FIDE block", async () => {
    render(<Home />);
    expect(await screen.findByText("Today's focus")).toBeInTheDocument();
    expect(screen.getByText(/You lose the most ground in the middlegame/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Practise middlegame puzzles/ })).toHaveAttribute(
      "href",
      "/puzzles?phase=middlegame",
    );
    expect(screen.getByText("Mistake of the week")).toBeInTheDocument();
    expect(screen.getByText("Your costliest move from the last 7 days.")).toBeInTheDocument();
    expect(screen.getByTestId("move-board")).toBeInTheDocument();
    expect(screen.getByText("+23 this month")).toBeInTheDocument();
    expect(screen.getByText("6 puzzles due for review")).toBeInTheDocument();
    expect(screen.getByTestId("shortcut-puzzles")).toHaveAttribute("href", "/puzzles");
    expect(screen.getByTestId("shortcut-lastGame")).toHaveAttribute("href", "/games/abc123");
    expect(screen.getByTestId("shortcut-coach")).toHaveAttribute("href", "/report");
    const fide = screen.getByTestId("fide-details") as HTMLDetailsElement;
    expect(fide.open).toBe(false);
    expect(screen.getByText("Show FIDE estimates")).toBeInTheDocument();
    expect(api.getOverview).toHaveBeenCalledTimes(1);
    expect(api.getFocus).toHaveBeenCalledTimes(1);
    expect(visibleText()).not.toMatch(/\bCPL\b|\bcp\b/);
  });

  it("uses the month caption and hides latest game when there is none", async () => {
    (api.getFocus as jest.Mock).mockResolvedValue(focus({ mistake_window_days: 30, latest_game_id: null }));
    render(<Home />);
    expect(await screen.findByText(/A quiet week, so this is your costliest move/)).toBeInTheDocument();
    expect(screen.getByText("Mistake of the month")).toBeInTheDocument();
    expect(screen.queryByText("Mistake of the week")).not.toBeInTheDocument();
    expect(screen.queryByTestId("shortcut-lastGame")).not.toBeInTheDocument();
  });

  it("hides the mistake section when there is none", async () => {
    (api.getFocus as jest.Mock).mockResolvedValue(focus({ mistake: null, mistake_window_days: null }));
    render(<Home />);
    expect(await screen.findByText("Today's focus")).toBeInTheDocument();
    expect(screen.queryByText("Mistake of the week")).not.toBeInTheDocument();
  });

  it("shows the low-data state with an analyze action when few games are analyzed", async () => {
    (api.getFocus as jest.Mock).mockResolvedValue(focus({ games_analyzed: 3, mistake: null, mistake_window_days: null }));
    render(<Home />);
    expect(await screen.findByTestId("low-data-partial")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Analyze more games/ })).toHaveAttribute("href", "/games");
  });

  it("degrades when the focus request fails: no focus card, no crash, no fake numbers", async () => {
    (api.getFocus as jest.Mock).mockRejectedValue(new Error("boom"));
    render(<Home />);
    expect(await screen.findByText("Welcome back")).toBeInTheDocument();
    expect(screen.queryByText("Today's focus")).not.toBeInTheDocument();
    expect(screen.queryByText("Mistake of the week")).not.toBeInTheDocument();
    expect(screen.queryByTestId("shortcut-lastGame")).not.toBeInTheDocument();
    expect(screen.queryByText(/puzzles? due/)).not.toBeInTheDocument();
    expect(screen.getByTestId("shortcut-coach")).toBeInTheDocument();
    expect(screen.getByText("+23 this month")).toBeInTheDocument();
  });
});

describe("monthRatingChange", () => {
  const h = (date: string, rating: number) => ({ date, rating, platform: "chesscom", time_class: "rapid" });
  const mid = new Date(2026, 5, 15);
  it("is latest minus last rating before the 1st", () => {
    const r = monthRatingChange(
      [h("2026-05-20T12:00:00", 1100), h("2026-06-02T12:00:00", 1090), h("2026-06-10T12:00:00", 1130)],
      mid,
    );
    expect(r?.delta).toBe(30);
  });
  it("is null with no games this month", () => {
    expect(monthRatingChange([h("2026-05-20T12:00:00", 1100)], mid)).toBeNull();
    expect(monthRatingChange([], mid)).toBeNull();
  });
});
