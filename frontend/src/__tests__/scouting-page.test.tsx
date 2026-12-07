/**
 * Opponent scout page: plain-language answer, boards oriented to the user,
 * your record in words, a plan per colour, numbers hidden until asked.
 */
import React from "react";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/api", () => ({ api: { scoutOpponent: jest.fn() } }));

import ScoutingPage from "@/app/(app)/scouting/page";
import { api } from "@/lib/api";
import type { OpponentOpening, ScoutReport } from "@/lib/types";

const mock = api.scoutOpponent as jest.Mock;

const opening = (over: Partial<OpponentOpening> = {}): OpponentOpening => ({
  eco: "C50",
  name: "Italian Game",
  games: 6,
  wins: 3,
  losses: 2,
  draws: 1,
  frequency_pct: 60,
  total_games: 10,
  sample_moves_san: ["e4", "e5", "Nf3", "Nc6", "Bc4"],
  your_record: { games: 6, wins: 3, draws: 1, losses: 2, score_pct: 58.3 },
  ...over,
});

const report = (over: Partial<ScoutReport> = {}): ScoutReport => ({
  status: "ok",
  opponent: {
    username: "rival",
    platform: "chesscom",
    games_analyzed: 20,
    rating: 1234,
    latest_rating: 1250,
    white_win_rate: 52,
    black_win_rate: 47,
    favorite_time_class: "rapid",
  },
  opponent_white_openings: [
    opening(),
    opening({ eco: "C45", name: "Scotch Game", frequency_pct: 2, your_record: undefined, sample_moves_san: [] }),
  ],
  opponent_black_openings: [
    opening({ eco: "B20", name: "Sicilian Defense", frequency_pct: 40, sample_moves_san: ["e4", "c5"], your_record: { games: 4, wins: 0, draws: 1, losses: 3, score_pct: 12.5 } }),
  ],
  cross_reference: { your_record_vs_their_white_openings: [], your_record_vs_their_black_openings: [] },
  recommendations: ["LEGACY_RECOMMENDATION go play"],
  first_moves: { white: [{ move: "e4", games: 15, pct: 75 }] },
  plan: {
    as_white: { kind: "avoid", eco: "B20", name: "Sicilian Defense" },
    as_black: { kind: "expect", eco: "C50", name: "Italian Game" },
  },
  ...over,
});

const submit = (name = "rival") => {
  fireEvent.change(screen.getByLabelText("Opponent username"), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: /^Scout(ing…)?$/ }));
};

beforeEach(() => mock.mockReset());

describe("ScoutingPage", () => {
  it("thin data: uses the real total, not a fixed 10", async () => {
    mock.mockResolvedValue(
      report({
        opponent_black_openings: [opening({ eco: "B20", name: "Sicilian Defense", games: 2, total_games: 3, frequency_pct: 66.7 })],
      }),
    );
    render(<ScoutingPage />);
    submit();
    expect(await screen.findByText("They play this in 2 of their 3 games")).toBeInTheDocument();
  });

  it("ok: answer, boards for the user's colour, record in words, plan, numbers hidden", async () => {
    mock.mockResolvedValue(report());
    const { container } = render(<ScoutingPage />);
    submit();
    expect(
      await screen.findByText(
        "They usually open with 1.e4, most often into Italian Game. You score well against it.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByTestId("based-on")).toHaveTextContent("Based on their 20 most recent games.");

    const white = screen.getByTestId("expect-white");
    expect(within(white).getByText("When they play White")).toBeInTheDocument();
    const cards = within(white).getAllByTestId("scout-card");
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText("They play this in 6 of their 10 games")).toBeInTheDocument();
    expect(
      within(cards[0]).getByText("You have won 3, drawn 1 and lost 2 against it"),
    ).toBeInTheDocument();
    // Opponent White: the user is Black, board seen from Black's side (a8 first square rendered... h1 first).
    const board = within(cards[0]).getByRole("img", {
      name: "Position after the usual first moves of Italian Game",
    });
    expect(board.querySelector("[data-square]")).toHaveAttribute("data-square", "h1");
    // Rare opening, no record, no sample moves: no board, card still shows.
    expect(within(cards[1]).getByText("They rarely play this")).toBeInTheDocument();
    expect(within(cards[1]).getByText("You have not played against it yet")).toBeInTheDocument();
    expect(within(cards[1]).queryByRole("img")).not.toBeInTheDocument();

    const black = screen.getByTestId("expect-black");
    const bBoard = within(black).getByRole("img");
    expect(bBoard.querySelector("[data-square]")).toHaveAttribute("data-square", "a8");

    const prep = screen.getByRole("link", { name: /As White: prepare for Sicilian Defense/ });
    expect(prep).toHaveAttribute("href", "/openings");
    expect(screen.getByText("You score poorly against it.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /As Black: expect Italian Game/ })).toBeInTheDocument();

    expect(container.textContent).not.toContain("LEGACY_");
    expect(container.textContent).not.toMatch(/1\.d4/);
  });

  it("ECO codes and exact numbers stay hidden until Show numbers", async () => {
    mock.mockResolvedValue(report());
    render(<ScoutingPage />);
    submit();
    await screen.findByText(/They usually open with/);
    expect(screen.getByText(/C50 · Italian Game/)).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show numbers" }));
    expect(screen.getByText(/C50 · Italian Game/)).toBeVisible();
    expect(screen.getByText("Chess.com · Latest rating: 1250")).toBeVisible();
    expect(screen.queryByText(/Their rating/)).not.toBeInTheDocument();
    window.localStorage.removeItem("chessint.showNumbers");
  });

  it("form inputs have visible labels", () => {
    render(<ScoutingPage />);
    const label = screen.getByText("Opponent username");
    expect(label.tagName).toBe("LABEL");
    expect(screen.getByLabelText("Opponent username")).toHaveAttribute("id", label.getAttribute("for"));
    expect(screen.getByText("Platform").tagName).toBe("LABEL");
    expect(screen.getByLabelText("Platform").tagName).toBe("SELECT");
  });

  it("numbers: few games and no placeholder win rate for an empty colour", async () => {
    mock.mockResolvedValue(
      report({
        opponent_black_openings: [],
        opponent_white_openings: [
          opening({ your_record: { games: 2, wins: 1, draws: 0, losses: 1, score_pct: null } }),
        ],
      }),
    );
    render(<ScoutingPage />);
    submit();
    await screen.findByText(/They usually open with/);
    fireEvent.click(screen.getByRole("button", { name: "Show numbers" }));
    expect(screen.getByText("You have only 2 games against it")).toBeVisible();
    expect(screen.queryByText(/You have no games against it/)).not.toBeInTheDocument();
    expect(screen.getByText("They win 52% of their games as White.")).toBeVisible();
    expect(screen.queryByText(/of their games as Black/)).not.toBeInTheDocument();
    window.localStorage.removeItem("chessint.showNumbers");
  });

  it("404 shows the not-found text with the username, no raw detail", async () => {
    mock.mockRejectedValue(Object.assign(new Error("User 'ghost' not found on chesscom"), { status: 404 }));
    const { container } = render(<ScoutingPage />);
    submit("ghost");
    expect(
      await screen.findByText(
        "We could not find ghost on Chess.com. Check the spelling and the site, then try again.",
      ),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain("User 'ghost' not found on chesscom");
  });

  it("unavailable and other errors show the generic retry text", async () => {
    mock.mockResolvedValueOnce(report({ status: "unavailable" }));
    const { container } = render(<ScoutingPage />);
    submit();
    expect(
      await screen.findByText("We could not scout this opponent right now. Please try again."),
    ).toBeInTheDocument();
    mock.mockRejectedValueOnce(new Error("Error fetching from chesscom: 502"));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
    expect(
      await screen.findByText("We could not scout this opponent right now. Please try again."),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain("502");
  });

  it("no_games shows a plain answer", async () => {
    mock.mockResolvedValue(
      report({
        status: "no_games",
        opponent: { ...report().opponent, games_analyzed: 0 },
        opponent_white_openings: [],
        opponent_black_openings: [],
      }),
    );
    render(<ScoutingPage />);
    submit();
    expect(
      await screen.findByText(
        "We could not find any recent games for rival. Check the username and the site, or try another opponent.",
      ),
    ).toBeInTheDocument();
  });

  it("thin: fewer than 10 games gets the caveat", async () => {
    mock.mockResolvedValue(report({ opponent: { ...report().opponent, games_analyzed: 4 }, first_moves: { white: [{ move: "e4", games: 4, pct: 100 }] } }));
    render(<ScoutingPage />);
    submit();
    expect(await screen.findByTestId("based-on")).toHaveTextContent(
      "Based on only 4 games, so treat this as a rough guide.",
    );
    expect(screen.getByText(/As White they most often play Italian Game/)).toBeInTheDocument();
  });

  it("ignores a stale response", async () => {
    let resolveFirst: (r: ScoutReport) => void = () => {};
    mock.mockImplementationOnce(() => new Promise<ScoutReport>((r) => (resolveFirst = r)));
    mock.mockResolvedValueOnce(
      report({ opponent: { ...report().opponent, username: "second" }, opponent_white_openings: [opening({ name: "London System" })] }),
    );
    render(<ScoutingPage />);
    submit("first");
    submit("second");
    expect(await screen.findByText(/into London System/)).toBeInTheDocument();
    resolveFirst(report());
    await waitFor(() => expect(screen.queryByText(/into Italian Game/)).not.toBeInTheDocument());
    expect(screen.getByText(/into London System/)).toBeInTheDocument();
  });
});
