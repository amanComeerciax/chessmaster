/**
 * Time management page: headline + rushed-move cards with clock context, zone
 * tiles, and no jargon (CPL, cp, centipawn, book move, Avg) visible by default.
 */
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/time-management",
}));

jest.mock("@/components/TeachingBoard", () => ({
  __esModule: true,
  default: () => <div data-testid="teaching-board" />,
}));

jest.mock("@/components/insight/MoveBoard", () => ({
  __esModule: true,
  default: (p: { ariaLabel: string }) => <div data-testid="move-board" aria-label={p.ariaLabel} />,
}));

jest.mock("@/components/GameFilterBar", () => ({
  __esModule: true,
  default: () => <div data-testid="filter-bar" />,
}));

jest.mock("@/lib/api", () => ({ api: { getTimeManagement: jest.fn() } }));

import TimeManagementPage from "@/app/(app)/time-management/page";
import { api } from "@/lib/api";
import type { MistakeOut, TimeManagementProfile } from "@/lib/types";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

function mistake(i: number, over: Partial<MistakeOut> = {}): MistakeOut {
  return {
    move_analysis_id: i,
    game_id: `g${i}`,
    move_number: 10 + i,
    player_color: "white",
    fen_before: START,
    move_uci: "e2e4",
    move_san: "e4",
    best_move_uci: "d2d4",
    best_move_san: "d4",
    refutation_uci: "e7e5",
    eval_before: 50,
    eval_after: -250,
    centipawn_loss: 300,
    classification: "blunder",
    game_phase: "middlegame",
    tactical_motifs: [],
    time_spent: 2,
    time_remaining: 250,
    opponent: "Magnus",
    played_at: null,
    ...over,
  };
}

const zone = (moves: number, mistakes: number) => ({ moves, mistakes, blunder_rate: 5, avg_cpl: 61 });

function fixture(over: Partial<TimeManagementProfile> = {}): TimeManagementProfile {
  return {
    time_per_move_by_phase: { opening: 6, middlegame: 9, endgame: 7 },
    time_vs_move_number: [
      { move: 1, avg_time: 3, avg_cpl: 10, sample_size: 20 },
      { move: 2, avg_time: 6, avg_cpl: 20, sample_size: 20 },
      { move: 3, avg_time: 9, avg_cpl: 30, sample_size: 20 },
    ],
    time_trouble_stats: {
      critical: zone(60, 6),
      low: zone(100, 4),
      normal: zone(300, 6),
      comfortable: zone(300, 3),
    },
    overthink_moves: [],
    underthink_blunders: [],
    rushed_mistakes: Array.from({ length: 8 }, (_, i) => mistake(i, { time_remaining: i === 1 ? null : 250 })),
    overthink_mistakes: [
      mistake(20, { time_spent: 48, centipawn_loss: 4, classification: "good", game_phase: "opening", eval_after: 45 }),
    ],
    rushed_share: { rushed: 9, total: 20 },
    avg_time_by_classification: {},
    time_class_breakdown: [
      { time_class: "blitz", games: 12, moves_analyzed: 800, avg_cpl: 45, time_trouble_pct: 12 },
    ],
    games_with_clock_data: 30,
    ...over,
  };
}

// Visible text only: drop `hidden` subtrees (the collapsed "Show numbers" panels).
function visibleText(): string {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[hidden]").forEach((n) => n.remove());
  return clone.textContent ?? "";
}

beforeEach(() => {
  window.localStorage.clear();
  (api.getTimeManagement as jest.Mock).mockResolvedValue(fixture());
});

describe("TimeManagementPage", () => {
  it("leads with the rush answer and shows clock context on rushed cards", async () => {
    // Both rush and runOut hit the severity cap here; rush wins the tie.
    (api.getTimeManagement as jest.Mock).mockResolvedValue(fixture({ rushed_share: { rushed: 18, total: 20 } }));
    render(<TimeManagementPage />);
    expect(
      await screen.findByRole("heading", { name: /18 of your 20 biggest mistakes were played in under 5 seconds\./ }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Played in 2 seconds, with 4:10 left").length).toBeGreaterThan(0);
    // The card with an unknown clock omits the "with ... left" part.
    expect(screen.getByText("Played in 2 seconds")).toBeInTheDocument();
    // 6 shown by default, "Show more" reveals the rest (8 rushed + 1 slow card -> boards).
    const rushedBoards = () => screen.getByTestId("rushed-section").querySelectorAll("[data-testid='move-board']");
    expect(rushedBoards()).toHaveLength(6);
    screen.getByRole("button", { name: "Show more" }).click();
    await waitFor(() => expect(rushedBoards()).toHaveLength(8));
  });

  it("names the phase to practise when rushed mistakes cluster in one", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(
      fixture({
        rushed_share: { rushed: 18, total: 20 },
        rushed_mistakes: Array.from({ length: 4 }, (_, i) => mistake(i, { game_phase: "endgame" })),
      }),
    );
    render(<TimeManagementPage />);
    const link = await screen.findByRole("link", { name: /Practise endgame puzzles/ });
    expect(link).toHaveAttribute("href", "/puzzles?phase=endgame");
  });

  it("falls back to the generic practise link when no phase leads", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(
      fixture({
        rushed_share: { rushed: 18, total: 20 },
        rushed_mistakes: [mistake(0, { game_phase: "endgame" }), mistake(1, { game_phase: "opening" })],
      }),
    );
    render(<TimeManagementPage />);
    expect(await screen.findByRole("link", { name: /Practise puzzles like these/ })).toHaveAttribute("href", "/puzzles");
  });

  it("shows three zone tiles in plain words", async () => {
    render(<TimeManagementPage />);
    await screen.findByTestId("zone-tile-plenty");
    expect(screen.getByTestId("zone-tile-plenty")).toHaveTextContent("1 big mistake in every 67 moves");
    expect(screen.getByTestId("zone-tile-low")).toHaveTextContent("1 big mistake in every 25 moves");
    expect(screen.getByTestId("zone-tile-critical")).toHaveTextContent("1 big mistake in every 10 moves");
  });

  it("shows the save section with a took-N-seconds card", async () => {
    render(<TimeManagementPage />);
    await screen.findByTestId("save-section");
    expect(screen.getByTestId("save-section")).toHaveTextContent("Took 48 seconds");
    expect(screen.getByTestId("save-section")).toHaveTextContent("over 45 seconds");
    expect(screen.getByTestId("save-section")).toHaveTextContent("A fine move, but it took a lot of your time.");
    expect(screen.getByTestId("save-section")).not.toHaveTextContent(/^Fine\.|\bFine\./);
  });

  it("hides the save section when there is nothing slow", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(fixture({ overthink_mistakes: [] }));
    render(<TimeManagementPage />);
    await screen.findByTestId("rushed-section");
    expect(screen.queryByTestId("save-section")).not.toBeInTheDocument();
  });

  it("shows no jargon by default", async () => {
    render(<TimeManagementPage />);
    await screen.findByTestId("zone-tile-plenty");
    const text = visibleText();
    expect(text).not.toMatch(/\bCPL\b/);
    expect(text).not.toMatch(/\bcp\b/i);
    expect(text).not.toMatch(/centipawn/i);
    expect(text).not.toMatch(/book move/i);
    expect(text).not.toMatch(/\bAvg\b/);
  });

  it("keeps raw numbers inside the collapsed Show numbers panel", async () => {
    render(<TimeManagementPage />);
    await screen.findByTestId("zone-tile-plenty");
    expect(document.body.textContent).toMatch(/CPL/);
    expect(visibleText()).not.toMatch(/CPL/);
  });

  it("thin data: low-data card, no headline, keeps concrete moves, hides rates", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(
      fixture({ games_with_clock_data: 4, rushed_share: { rushed: 0, total: 0 } }),
    );
    render(<TimeManagementPage />);
    expect(await screen.findByTestId("low-data-partial")).toBeInTheDocument();
    expect(screen.queryByText("Am I using my clock well?")).not.toBeInTheDocument();
    expect(screen.getByTestId("rushed-section")).toBeInTheDocument();
    expect(screen.queryByTestId("zone-tile-plenty")).not.toBeInTheDocument();
    expect(screen.queryByTestId("control-card-rapid")).not.toBeInTheDocument();
  });

  it("fine headline when nothing stands out", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(
      fixture({
        rushed_share: { rushed: 1, total: 20 },
        overthink_mistakes: [],
        time_trouble_stats: { critical: zone(60, 2), low: zone(100, 3), normal: zone(300, 9), comfortable: zone(300, 9) },
      }),
    );
    render(<TimeManagementPage />);
    expect(
      await screen.findByRole("heading", { name: /Your clock use looks fine\./ }),
    ).toBeInTheDocument();
  });

  it("no clock data at all: empty state", async () => {
    (api.getTimeManagement as jest.Mock).mockResolvedValue(fixture({ games_with_clock_data: 0 }));
    render(<TimeManagementPage />);
    expect(await screen.findByText("No clock data yet")).toBeInTheDocument();
  });
});
