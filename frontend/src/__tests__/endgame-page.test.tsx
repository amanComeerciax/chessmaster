/**
 * Endgame page: "won X of Y" headline, slipped endgames drawn on boards with a
 * Play-it-out link, type cards with a practise link, no jargon visible by default.
 */
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/endgame",
}));
jest.mock("@/components/TeachingBoard", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/insight/MoveBoard", () => ({
  __esModule: true,
  default: (p: { ariaLabel: string; orientation?: string; fen: string }) => (
    <div data-testid="move-board" data-orientation={p.orientation} data-fen={p.fen} aria-label={p.ariaLabel} />
  ),
}));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/lib/api", () => ({ api: { getEndgameReport: jest.fn() } }));

import EndgamePage from "@/app/(app)/endgame/page";
import { api } from "@/lib/api";
import type { EndgameReport, EndgameFailure, MistakeOut } from "@/lib/types";

const EG_FEN = "4k3/8/8/8/8/8/4R3/4K3 w - - 0 1";

function mistake(i: number): MistakeOut {
  return {
    move_analysis_id: i, game_id: `g${i}`, move_number: 40 + i, player_color: "black",
    fen_before: EG_FEN, move_uci: "e1d1", move_san: "Kd1", best_move_uci: "e2e8", best_move_san: "Re8+",
    refutation_uci: null, eval_before: 400, eval_after: 0, centipawn_loss: 400, classification: "blunder",
    game_phase: "endgame", tactical_motifs: [], time_spent: null, time_remaining: null, opponent: "Magnus", played_at: null,
  };
}

function failure(i: number, over: Partial<EndgameFailure> = {}): EndgameFailure {
  return {
    game_id: `g${i}`, endgame_type: "Rook Endgame", result: "draw", entering_eval: 300 - i * 10,
    avg_cpl: 88, blunders: 2, opponent: "Magnus", played_at: "2026-11-01T10:00:00Z",
    fen: EG_FEN, player_color: i === 0 ? "black" : "white", key_mistake: mistake(i), ...over,
  };
}

function fixture(over: Partial<EndgameReport> = {}): EndgameReport {
  const row = (type: string, games: number, had: number, conv: number) => ({
    type, games, had_advantage: had, converted: conv, failed: had - conv,
    conversion_rate: had ? conv / had : null, avg_cpl: 71, total_blunders: 3,
  });
  return {
    overall: { games_with_endgame: 25, avg_endgame_cpl: 71 },
    conversion: { won: 6, total: 10 },
    by_type: [row("Rook Endgame", 12, 5, 4), row("King + Pawn", 8, 2, 1), row("Bishop Endgame", 5, 3, 1), row("Weird Thing", 2, 0, 0)],
    worst_games: Array.from({ length: 5 }, (_, i) => failure(i)),
    recommendations: ["Your average centipawn loss in Rook Endgames is 71"],
    ...over,
  };
}

function visibleText(): string {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[hidden]").forEach((n) => n.remove());
  return clone.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.clear();
  (api.getEndgameReport as jest.Mock).mockResolvedValue(fixture());
});

describe("EndgamePage", () => {
  it("leads with won X of Y and a practise action", async () => {
    render(<EndgamePage />);
    expect(
      await screen.findByRole("heading", { name: /You won 6 of the 10 endgames where you were clearly ahead\./ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Do I win the games I should win?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Practise endgame puzzles" })).toHaveAttribute("href", "/puzzles?phase=endgame");
  });

  it("good rate sends to the learn lesson; none state asks for more games", async () => {
    (api.getEndgameReport as jest.Mock).mockResolvedValue(fixture({ conversion: { won: 8, total: 10 } }));
    const { unmount } = render(<EndgamePage />);
    expect(await screen.findByRole("link", { name: "Learn how to win won endgames" })).toHaveAttribute("href", "/learn/improve-endgame");
    unmount();
    (api.getEndgameReport as jest.Mock).mockResolvedValue(fixture({ conversion: { won: 0, total: 0 } }));
    render(<EndgamePage />);
    expect(await screen.findByText("No endgames yet where you were clearly ahead.")).toBeInTheDocument();
  });

  it("skips the start board when key_mistake.fen_before has the same placement as fen", async () => {
    const same = "4k3/8/8/8/8/8/4R3/4K3 b - - 3 40";
    (api.getEndgameReport as jest.Mock).mockResolvedValue(
      fixture({
        worst_games: [failure(0, { key_mistake: { ...mistake(0), fen_before: same } })],
      }),
    );
    render(<EndgamePage />);
    const row = await screen.findByTestId("slipped-game");
    // one board for the row: the key-mistake card's; the caption is still shown
    expect(row.querySelectorAll("[data-testid='move-board']")).toHaveLength(1);
    expect(row.querySelector("[data-testid='move-board']")).toHaveAttribute("data-fen", same);
    expect(screen.getByText("You were ahead by about a knight or bishop here")).toBeInTheDocument();
  });

  it("draws slipped endgames on boards (3 then all), oriented to the player, with Play it out links", async () => {
    render(<EndgamePage />);
    await screen.findByTestId("slipped-section");
    const boards = () => screen.getByTestId("slipped-section").querySelectorAll("[data-testid='move-board']");
    // each slipped game: the start board is skipped (same placement as the key mistake), the key-mistake card board remains
    expect(screen.getAllByTestId("slipped-game")).toHaveLength(3);
    expect(boards().length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText("You were ahead by about a knight or bishop here").length).toBeGreaterThan(0);
    const first = screen.getAllByTestId("slipped-game")[0].querySelector("[data-testid='move-board']")!;
    expect(first.getAttribute("data-orientation")).toBe("black");
    const links = screen.getAllByRole("link", { name: "Play it out" });
    expect(links[0]).toHaveAttribute("href", `/learn/coach?fen=${encodeURIComponent(EG_FEN)}&color=black`);
    screen.getByRole("button", { name: "Show more" }).click();
    await waitFor(() => expect(screen.getAllByTestId("slipped-game")).toHaveLength(5));
  });

  it("shows type cards with won X of Y, grade, practise link, merging minor pieces", async () => {
    render(<EndgamePage />);
    await screen.findByTestId("types-section");
    expect(screen.getByTestId("type-card-rook")).toHaveTextContent("Rook endgames");
    expect(screen.getByTestId("type-card-rook")).toHaveTextContent("Won 4 of 5");
    expect(screen.getByTestId("type-card-rook")).toHaveTextContent("Strong");
    expect(screen.getByTestId("type-card-pawn")).toHaveTextContent("Not enough games yet");
    expect(screen.getByTestId("type-card-minor")).toHaveTextContent("Won 1 of 3");
    expect(screen.getByTestId("type-card-minor")).toHaveTextContent("Needs work");
    expect(screen.getByTestId("type-card-other")).toHaveTextContent("Other endgames");
    expect(screen.getByRole("link", { name: "Practise rook endgames" })).toHaveAttribute("href", "/puzzles?phase=endgame");
  });

  it("shows no jargon by default", async () => {
    render(<EndgamePage />);
    await screen.findByTestId("types-section");
    const text = visibleText();
    expect(text).not.toMatch(/CPL|centipawn|\bcp\b|Conversion|Avg|Average/i);
    expect(text).not.toContain("Endgame Drills");
    expect(text).not.toContain("Your average centipawn loss");
  });

  it("thin data shows the low-data banner, keeps concrete slips, hides per-type rates", async () => {
    (api.getEndgameReport as jest.Mock).mockResolvedValue(
      fixture({ overall: { games_with_endgame: 4, avg_endgame_cpl: 50 } }),
    );
    render(<EndgamePage />);
    await screen.findByTestId("slipped-section");
    expect(screen.queryByTestId("types-section")).not.toBeInTheDocument();
    expect(document.body.textContent).toMatch(/4 endgames/);
  });

  it("empty report shows the empty state", async () => {
    (api.getEndgameReport as jest.Mock).mockResolvedValue(fixture({ overall: { games_with_endgame: 0, avg_endgame_cpl: 0 } }));
    render(<EndgamePage />);
    expect(await screen.findByText("No endgame data yet")).toBeInTheDocument();
  });
});
