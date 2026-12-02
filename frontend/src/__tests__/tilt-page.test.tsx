/**
 * Losing-streaks page: session cards summarise wins, losses and (only when
 * there are any) draws, with one result dot per game.
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/tilt",
}));
jest.mock("@/components/TeachingBoard", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/insight/MoveBoard", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/lib/api", () => ({ api: { getTiltReport: jest.fn() } }));

import TiltPage from "@/app/(app)/tilt/page";
import { api } from "@/lib/api";
import type { SessionSummary, TiltReport } from "@/lib/types";

function session(date: string, results: string[], ratingChange: number): SessionSummary {
  const wins = results.filter((r) => r === "win").length;
  const losses = results.filter((r) => r === "loss").length;
  return {
    date,
    game_count: results.length,
    wins,
    losses,
    rating_change: ratingChange,
    games: results.map((result, i) => ({
      game_id: `${date}-${i}`,
      game_number: i + 1,
      result,
      rating: 1500,
      blunder_rate: 0,
      big_mistakes: 0,
      cumulative_losses: 0,
    })),
  };
}

function report(sessions: SessionSummary[]): TiltReport {
  return {
    streaks: {
      max_win_streak: 3,
      max_loss_streak: 3,
      avg_win_streak: 1.5,
      avg_loss_streak: 1.5,
      total_win_streaks: 2,
      total_loss_streaks: 2,
    },
    blunder_by_losing_streak: {},
    sessions,
    rating_drops: [],
    recommendations: [],
    by_losses: [],
    tilt_verdict: "not_enough",
  };
}

describe("TiltPage session cards", () => {
  it("counts draws in the summary only when the session had any", async () => {
    (api.getTiltReport as jest.Mock).mockResolvedValue(
      report([
        session("2026-11-20", ["win", "loss", "loss", "loss", "draw"], -48),
        session("2026-11-12", ["loss", "loss", "win"], -22),
      ]),
    );
    render(<TiltPage />);
    const cards = await screen.findAllByTestId("session-card");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("1 won, 3 lost, 1 drawn");
    expect(cards[1]).toHaveTextContent("1 won, 2 lost");
    expect(cards[1]).not.toHaveTextContent("drawn");
    // One dot per game, with the full result in its label.
    expect(screen.getByRole("button", { name: /Game 5: drawn/ })).toHaveTextContent("D");
  });
});
