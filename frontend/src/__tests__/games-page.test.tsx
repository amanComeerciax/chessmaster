/**
 * Games list: worth-a-look chips, the answer, analyze buttons, failure vs
 * empty, stale responses, and the desktop/mobile markup.
 */
import React from "react";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/api", () => ({ api: { getGames: jest.fn() } }));
jest.mock("@/lib/analyze", () => ({ runAnalysis: jest.fn() }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
const mockPush = jest.fn();

import GamesPage from "@/app/(app)/games/page";
import { api } from "@/lib/api";
import { runAnalysis } from "@/lib/analyze";
import type { GameSummary } from "@/lib/types";

const getGames = api.getGames as jest.Mock;
const run = runAnalysis as jest.Mock;

const g = (id: string, day: number, over: Partial<GameSummary> = {}): GameSummary => ({
  id,
  platform: "chesscom",
  player_color: "white",
  time_class: "rapid",
  result: "win",
  result_detail: null,
  player_rating: 1500,
  opponent_rating: 1500,
  opponent_name: `opp-${id}`,
  opening_eco: "B12",
  opening_name: "Caro-Kann Defense",
  num_moves: 30,
  played_at: `2025-06-${String(day).padStart(2, "0")}T12:00:00`,
  platform_accuracy: null,
  accuracy: 80,
  accuracy_source: "chessint",
  is_analyzed: true,
  review_flag: null,
  ...over,
});

beforeEach(() => {
  getGames.mockReset();
  run.mockReset();
  mockPush.mockReset();
});

describe("games page", () => {
  it("shows worth-a-look chips with words and the answer for a thrown win", async () => {
    getGames.mockResolvedValue([
      g("tw", 10, { result: "loss", review_flag: "threw_win" }),
      g("cb", 12, { review_flag: "comeback" }),
      g("plain", 14),
    ]);
    render(<GamesPage />);
    const table = await screen.findByTestId("games-table");
    expect(within(table).getByText(/Worth a look: You were winning/)).toBeInTheDocument();
    expect(within(table).getByText(/Worth a look: You came back from losing/)).toBeInTheDocument();
    expect(within(table).getAllByText(/Worth a look/)).toHaveLength(2);

    expect(screen.getByText("Which game should I look at?")).toBeInTheDocument();
    expect(screen.getByText(/against opp-tw is worth a look: you were winning and lost/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review this game" })).toHaveAttribute("href", "/games/tw");
  });

  it("points to the newest analyzed game when nothing is flagged", async () => {
    getGames.mockResolvedValue([g("a", 3), g("b", 9)]);
    render(<GamesPage />);
    await screen.findByTestId("games-table");
    expect(screen.getByText(/Your latest analyzed game was against opp-b/)).toBeInTheDocument();
  });

  it("offers Analyze instead of a dash, and does not navigate when clicked", async () => {
    getGames.mockResolvedValue([g("raw", 5, { is_analyzed: false, accuracy: null, accuracy_source: null })]);
    let release!: () => void;
    run.mockImplementation(() => new Promise<void>((res) => (release = res)));
    render(<GamesPage />);
    const table = await screen.findByTestId("games-table");
    expect(screen.getByText(/None of these games is analyzed yet/)).toBeInTheDocument();

    const btn = within(table).getByRole("button", { name: "Analyze your game against opp-raw" });
    fireEvent.click(btn);
    expect(mockPush).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledWith(expect.any(Function), { gameId: "raw" });
    await waitFor(() => expect(btn).toBeDisabled());
    expect(btn).toHaveTextContent("Analyzing…");

    await act(async () => release());
    await waitFor(() => expect(btn).not.toBeDisabled());
  });

  it("shows a plain inline message when analysis fails", async () => {
    getGames.mockResolvedValue([g("raw", 5, { is_analyzed: false, accuracy: null, accuracy_source: null })]);
    run.mockRejectedValue(new Error("engine exploded"));
    render(<GamesPage />);
    const table = await screen.findByTestId("games-table");
    fireEvent.click(within(table).getByRole("button", { name: /Analyze your game/ }));
    const alert = await within(table).findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't analyze this game. Please try again.");
    expect(screen.queryByText(/engine exploded/)).toBeNull();
  });

  it("says analysis is already running when another run holds the lock", async () => {
    const { AnalysisBusyError } = jest.requireActual("@/lib/analysisBusy");
    getGames.mockResolvedValue([g("raw", 5, { is_analyzed: false, accuracy: null, accuracy_source: null })]);
    run.mockRejectedValue(new AnalysisBusyError());
    render(<GamesPage />);
    const table = await screen.findByTestId("games-table");
    fireEvent.click(within(table).getByRole("button", { name: /Analyze your game/ }));
    const alert = await within(table).findByRole("alert");
    expect(alert).toHaveTextContent("Analysis is already running");
  });

  it("row click opens the game, the opponent is a real link", async () => {
    getGames.mockResolvedValue([g("a", 3)]);
    render(<GamesPage />);
    const table = await screen.findByTestId("games-table");
    expect(within(table).getByRole("link", { name: /Open review of game against opp-a/ })).toHaveAttribute("href", "/games/a");
    expect(table.querySelector("tr[role=link]")).toBeNull();
    fireEvent.click(within(table).getByText("Caro-Kann Defense"));
    expect(mockPush).toHaveBeenCalledWith("/games/a");
  });

  it("shows a retry for a failed load, not the empty state", async () => {
    getGames.mockRejectedValueOnce(new Error("down"));
    render(<GamesPage />);
    expect(await screen.findByText("We couldn't load your games")).toBeInTheDocument();
    expect(screen.queryByText("No games yet")).toBeNull();

    getGames.mockResolvedValueOnce([g("a", 3)]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("games-table")).toBeInTheDocument();
  });

  it("shows the empty state when there are no games", async () => {
    getGames.mockResolvedValue([]);
    render(<GamesPage />);
    expect(await screen.findByText("No games yet")).toBeInTheDocument();
  });

  it("ignores a stale response after the filters change", async () => {
    let slow!: (v: GameSummary[]) => void;
    getGames.mockImplementationOnce(() => new Promise((res) => (slow = res)));
    getGames.mockResolvedValueOnce([g("fresh", 9, { opponent_name: "freshie" })]);
    render(<GamesPage />);
    fireEvent.change(screen.getByLabelText("Filter by result"), { target: { value: "win" } });
    const table = await screen.findByTestId("games-table");
    expect(within(table).getByText("freshie")).toBeInTheDocument();
    await act(async () => slow([g("stale", 1, { opponent_name: "stalie" })]));
    expect(screen.queryByText("stalie")).toBeNull();
    expect(screen.getAllByText("freshie").length).toBeGreaterThan(0);
  });

  it("mobile cards: opponent, chip, analyze; button is not inside a link", async () => {
    getGames.mockResolvedValue([
      g("raw", 5, { is_analyzed: false, accuracy: null, accuracy_source: null }),
      g("tw", 10, { result: "loss", review_flag: "threw_win" }),
    ]);
    render(<GamesPage />);
    const cards = await screen.findByTestId("games-cards");
    expect(cards.className).toContain("md:hidden");
    expect(within(cards).getByText("opp-raw")).toBeInTheDocument();
    expect(within(cards).getByText(/Worth a look: You were winning/)).toBeInTheDocument();
    const btn = within(cards).getByRole("button", { name: /Analyze your game against opp-raw/ });
    expect(btn.closest("a")).toBeNull();
    expect(btn.className).toContain("min-h-11");
  });
});
