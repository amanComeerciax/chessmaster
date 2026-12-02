/**
 * Openings page: colour tabs, plain headline, a board and a verdict on every
 * card, no jargon or opening codes visible by default.
 */
import React from "react";
import { render, screen, within, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/openings",
}));
jest.mock("@/components/TeachingBoard", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/components/insight/MoveBoard", () => ({
  __esModule: true,
  default: (p: { ariaLabel: string; orientation?: string; fen: string }) => (
    <div data-testid="move-board" data-orientation={p.orientation} data-fen={p.fen} aria-label={p.ariaLabel} />
  ),
}));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
jest.mock("@/lib/api", () => ({ api: { getOpenings: jest.fn() } }));

import OpeningsPage from "@/app/(app)/openings/page";
import { api } from "@/lib/api";
import type { OpeningNode, MistakeOut } from "@/lib/types";

const mistake: MistakeOut = {
  move_analysis_id: 1, game_id: "g1", move_number: 4, player_color: "white",
  fen_before: "rnbqkb1r/pppp1ppp/5n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3",
  move_uci: "f3e5", move_san: "Nxe5", best_move_uci: "b1c3", best_move_san: "Nc3",
  refutation_uci: null, eval_before: 30, eval_after: -250, centipawn_loss: 280, classification: "blunder",
  game_phase: "opening", tactical_motifs: [], time_spent: null, time_remaining: null, opponent: "Magnus", played_at: null,
};

function node(over: Partial<OpeningNode>): OpeningNode {
  return {
    eco: "C20", name: "King's Pawn Game", color: "white", games: 12, wins: 8, losses: 3, draws: 1,
    avg_cpl: 41.2, sample_moves_san: ["e4", "e5", "Nf3", "Nf6"], first_mistake: null, ...over,
  };
}

function fixture(): OpeningNode[] {
  return [
    node({}),
    node({ eco: "B20", name: "Sicilian Defence", games: 10, wins: 2, losses: 8, draws: 0, first_mistake: mistake }),
    node({ eco: "A00", name: "Grob Opening", games: 3, wins: 3, losses: 0, draws: 0 }),
    node({ eco: "C50", name: "Italian Game", color: "black", games: 6, wins: 3, losses: 2, draws: 1, sample_moves_san: ["e4", "e5"] }),
  ];
}

function visibleText(): string {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[hidden]").forEach((n) => n.remove());
  return clone.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.clear();
  (api.getOpenings as jest.Mock).mockResolvedValue(fixture());
});

describe("OpeningsPage", () => {
  it("leads with best and worst opening for the default colour", async () => {
    render(<OpeningsPage />);
    expect(
      await screen.findByRole("heading", { name: /You score best with King's Pawn Game; you struggle with Sicilian Defence\./ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Which openings work for me?")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "As White", selected: true })).toBeInTheDocument();
  });

  it("draws a board per card, oriented to the colour, with verdict chips", async () => {
    render(<OpeningsPage />);
    const cards = await screen.findAllByTestId("opening-card");
    expect(cards).toHaveLength(3);
    cards.forEach((c) => expect(within(c).getByTestId("move-board")).toHaveAttribute("data-orientation", "white"));
    expect(within(cards[0]).getByTestId("verdict-chip")).toHaveTextContent("Keep playing");
    expect(within(cards[1]).getByTestId("verdict-chip")).toHaveTextContent("Needs work");
    expect(within(cards[2]).getByTestId("verdict-chip")).toHaveTextContent("Too few games");
    expect(within(cards[0]).getByText("Played 12 times")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Won 8")).toBeInTheDocument();
  });

  it("excludes openings with fewer than 5 games from the headline", async () => {
    render(<OpeningsPage />);
    await screen.findAllByTestId("opening-card");
    expect(screen.queryByRole("heading", { name: /Grob/ })).toBeInTheDocument(); // card title only
    expect(screen.getByRole("heading", { level: 2, name: /You score best with King's/ })).toBeInTheDocument();
  });

  it("switches to the Black tab", async () => {
    render(<OpeningsPage />);
    await screen.findAllByTestId("opening-card");
    fireEvent.click(screen.getByRole("tab", { name: "As Black" }));
    const cards = screen.getAllByTestId("opening-card");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByTestId("move-board")).toHaveAttribute("data-orientation", "black");
    expect(screen.getByRole("heading", { level: 2, name: /You score best with Italian Game\./ })).toBeInTheDocument();
  });

  it("expands the first mistake only where one exists", async () => {
    render(<OpeningsPage />);
    const cards = await screen.findAllByTestId("opening-card");
    // One on the Sicilian card, one in the headline pointing at it.
    expect(screen.getAllByRole("button", { name: "See where you go wrong" })).toHaveLength(2);
    expect(within(cards[0]).queryByRole("button", { name: "See where you go wrong" })).toBeNull();
    fireEvent.click(within(cards[1]).getByRole("button", { name: "See where you go wrong" }));
    expect(within(cards[1]).getByRole("button", { name: "Hide this" })).toHaveAttribute("aria-expanded", "true");
    expect(visibleText()).toContain("vs Magnus");
  });

  it("headline action opens the worst opening's mistake", async () => {
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    render(<OpeningsPage />);
    const cards = await screen.findAllByTestId("opening-card");
    const answer = screen.getByRole("heading", { level: 2, name: /struggle/ }).closest("section")!;
    fireEvent.click(within(answer).getByRole("button", { name: /See where you go wrong/ }));
    expect(within(cards[1]).getByRole("button", { name: "Hide this" })).toBeInTheDocument();
  });

  it("shows no jargon or opening codes by default", async () => {
    render(<OpeningsPage />);
    await screen.findAllByTestId("opening-card");
    fireEvent.click(screen.getAllByRole("button", { name: "See where you go wrong" })[0]);
    const text = visibleText();
    expect(text).not.toMatch(/CPL|centipawn|\bcp\b|\bECO\b/i);
    expect(text).not.toMatch(/\b[A-E]\d\d\b/);
  });

  it("puts the opening code and CPL behind Show numbers", async () => {
    render(<OpeningsPage />);
    const cards = await screen.findAllByTestId("opening-card");
    fireEvent.click(within(cards[0]).getByRole("button", { name: "Show numbers" }));
    expect(within(cards[0]).getByText("C20")).toBeVisible();
    expect(within(cards[0]).getByText("41.2")).toBeVisible();
  });

  it("falls back to the start position when sample moves are invalid", async () => {
    (api.getOpenings as jest.Mock).mockResolvedValue([node({ sample_moves_san: ["e4", "Qh9"] })]);
    render(<OpeningsPage />);
    const board = await screen.findByTestId("move-board");
    expect(board.getAttribute("data-fen")).toMatch(/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR/);
  });

  it("shows a low-data panel with few games and still lists what exists", async () => {
    (api.getOpenings as jest.Mock).mockResolvedValue([node({ games: 4, wins: 2, losses: 2, draws: 0 })]);
    render(<OpeningsPage />);
    expect(await screen.findByTestId("low-data-partial")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /Play at least 5 games with an opening/ })).toBeInTheDocument();
    expect(screen.getAllByTestId("opening-card")).toHaveLength(1);
  });

  it("shows exactly one sync prompt when data is thin and no headline opening qualifies", async () => {
    (api.getOpenings as jest.Mock).mockResolvedValue([node({ games: 4, wins: 2, losses: 2, draws: 0 })]);
    render(<OpeningsPage />);
    await screen.findByTestId("low-data-partial");
    expect(screen.getAllByRole("link", { name: "Sync more games" })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: /Play at least 5 games/ })).toBeInTheDocument();
  });

  it("shows an empty state with no openings", async () => {
    (api.getOpenings as jest.Mock).mockResolvedValue([]);
    render(<OpeningsPage />);
    expect(await screen.findByText("No opening data yet")).toBeInTheDocument();
  });
});
