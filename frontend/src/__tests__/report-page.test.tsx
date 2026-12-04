/**
 * AI coach report page: three priorities above a collapsible full report,
 * cited positions as boards, quota and failure messages inline, locale handling.
 */
import React from "react";
import { render, screen, fireEvent, waitFor, within, act } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/api", () => ({
  api: {
    getLatestReport: jest.fn(),
    getReportStatus: jest.fn(),
    getReportQuota: jest.fn(),
    generateReport: jest.fn(),
  },
}));

import ReportPage from "@/app/(app)/report/page";
import { api } from "@/lib/api";
import type { MistakeOut, ReportData, ReportPriority } from "@/lib/types";

const latest = api.getLatestReport as jest.Mock;
const status = api.getReportStatus as jest.Mock;
const quotaApi = api.getReportQuota as jest.Mock;
const generate = api.generateReport as jest.Mock;

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const mistake = (id: number, over: Partial<MistakeOut> = {}): MistakeOut => ({
  move_analysis_id: id,
  game_id: `g${id}`,
  move_number: 12,
  player_color: "white",
  fen_before: START,
  move_uci: "a2a3",
  move_san: "a3",
  best_move_uci: "e2e4",
  best_move_san: "e4",
  refutation_uci: null,
  eval_before: 20,
  eval_after: -150,
  centipawn_loss: 170,
  classification: "mistake",
  game_phase: "opening",
  tactical_motifs: [],
  time_spent: null,
  time_remaining: null,
  opponent: "rival",
  played_at: "2026-11-01T10:00:00Z",
  ...over,
});

const priority = (over: Partial<ReportPriority> = {}): ReportPriority => ({
  title: "Stop leaving pieces hanging",
  why: "You gave away loose pieces in many games.",
  action_key: "puzzles",
  example: null,
  ...over,
});

const PROSE = [
  "Intro line from the coach.",
  "",
  "## Opening habits",
  "You play the same line each time.",
  "[[pos:11]]",
  "[[pos:999]]",
  "",
  "## Endgames",
  "Convert your advantages.",
].join("\n");

const report = (over: Partial<ReportData> = {}): ReportData => ({
  id: 1,
  generated_at: "2026-12-01T10:00:00Z",
  games_count: 42,
  report_text: PROSE,
  report_json: {},
  priorities: [priority({ example: mistake(11) }), priority({ title: "Use your clock", action_key: "time_management" })],
  locale: "en",
  positions: { "11": mistake(11) },
  ...over,
});

beforeEach(() => {
  jest.useRealTimers();
  latest.mockReset().mockResolvedValue(null);
  status.mockReset().mockResolvedValue({ status: "done", error: null });
  quotaApi.mockReset().mockResolvedValue({ used: 1, limit: 3, remaining: 2, unlimited: false });
  generate.mockReset().mockResolvedValue({ message: "Report generation started" });
});

async function renderPage(r: ReportData | null) {
  latest.mockResolvedValue(r);
  const utils = render(<ReportPage />);
  await screen.findByRole("heading", { level: 1 });
  return utils;
}

describe("ReportPage priorities", () => {
  it("answers with the first priority and shows one card per priority", async () => {
    await renderPage(report());
    const answer = screen.getByLabelText("What would a coach tell me?");
    expect(within(answer).getByText(/Stop leaving pieces hanging/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "2 things to work on" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("does not say three when there are fewer, and says the one thing for a single priority", async () => {
    await renderPage(report({ priorities: [priority()] }));
    expect(screen.getByRole("heading", { name: "The thing to work on first" })).toBeInTheDocument();
    expect(screen.queryByText(/three/i)).not.toBeInTheDocument();
  });

  it("with an example: a compact MistakeCard; without: only the card text", async () => {
    await renderPage(report());
    const cards = screen.getAllByRole("article");
    expect(within(cards[0]).getByTestId("mistake-card")).toBeInTheDocument();
    expect(within(cards[1]).queryByTestId("mistake-card")).not.toBeInTheDocument();
    expect(within(cards[1]).getByText("Use your clock")).toBeInTheDocument();
  });

  it("maps action_key to its route and falls back to /weaknesses for unknown keys", async () => {
    await renderPage(
      report({
        priorities: [
          priority({ action_key: "puzzles" }),
          priority({ title: "B", action_key: "time_management" }),
          priority({ title: "C", action_key: "teleport" }),
        ],
      }),
    );
    const cards = screen.getAllByRole("article");
    expect(within(cards[0]).getByRole("link", { name: /Practise puzzles/ })).toHaveAttribute("href", "/puzzles");
    expect(within(cards[1]).getByRole("link", { name: /Look at my time use/ })).toHaveAttribute(
      "href",
      "/time-management",
    );
    expect(within(cards[2]).getByRole("link", { name: /See my mistakes/ })).toHaveAttribute("href", "/weaknesses");
  });

  it("old report without priorities: generic answer, no priorities section, everything open", async () => {
    await renderPage(report({ priorities: undefined, positions: undefined, locale: undefined }));
    const answer = screen.getByLabelText("What would a coach tell me?");
    expect(within(answer).getByText(/written up what to work on/)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
    expect(screen.queryByText(/things to work on/)).not.toBeInTheDocument();
    for (const b of screen.getAllByRole("button", { expanded: true })) expect(b).toBeInTheDocument();
    expect(screen.getByText("You play the same line each time.")).toBeVisible();
    expect(screen.queryByText(/\[\[pos/)).not.toBeInTheDocument();
  });

  it("old FEN report keeps rendering its code line", async () => {
    await renderPage(
      report({
        priorities: [],
        positions: undefined,
        report_text: "## Old\nFEN: 8/8/8/8/8/8/8/8 w - - 0 1\nAdvice.",
      }),
    );
    expect(screen.getByText("FEN: 8/8/8/8/8/8/8/8 w - - 0 1")).toBeVisible();
  });
});

describe("ReportPage full report", () => {
  it("is collapsed when priorities exist and expands on click with accessible buttons", async () => {
    await renderPage(report());
    const toggle = screen.getByRole("button", { name: "Opening habits" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.className).toMatch(/min-h-11/);
    // jsdom has no Tailwind CSS: collapsed state is the `hidden` class on the panel.
    const collapsed = () => !!screen.getByText("You play the same line each time.").closest("div.hidden");
    expect(collapsed()).toBe(true);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(collapsed()).toBe(false);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(collapsed()).toBe(true);
  });

  it("renders a known position token as a board and nothing for an unknown id", async () => {
    await renderPage(report());
    fireEvent.click(screen.getByRole("button", { name: "Opening habits" }));
    const figures = screen.getAllByTestId("report-position");
    expect(figures).toHaveLength(1);
    expect(
      within(figures[0]).getByRole("img", {
        name: "Position before your move. You played a3; a better move was e4.",
      }),
    ).toBeInTheDocument();
    expect(figures[0].querySelector('[data-arrow="bad"]')).toBeInTheDocument();
    expect(figures[0].querySelector('[data-arrow="good"]')).toBeInTheDocument();
    expect(within(figures[0]).getByText("Move 6: you played a3, a better move was e4")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\[\[pos/);
  });

  it("orients the board to the player's colour", async () => {
    await renderPage(
      report({ positions: { "11": mistake(11, { player_color: "black" }) } }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Opening habits" }));
    const fig = screen.getByTestId("report-position");
    // Black at the bottom: the first square rendered is h1.
    expect(fig.querySelector("[data-square]")).toHaveAttribute("data-square", "h1");
  });

  it("collapsed panels use the hidden class (not the attribute) so print:block can win", async () => {
    await renderPage(report());
    const panel = document.getElementById(
      screen.getByRole("button", { name: "Endgames" }).getAttribute("aria-controls") as string,
    ) as HTMLElement;
    expect(panel).not.toHaveAttribute("hidden");
    expect(panel.className).toMatch(/(^|\s)hidden(\s|$)/);
    expect(panel.className).toMatch(/print:block/);
  });
});

describe("ReportPage generate", () => {
  it("sends the UI locale", async () => {
    const intl = require("next-intl");
    const spy = jest.spyOn(intl, "useLocale").mockReturnValue("hi");
    try {
      await renderPage(null);
      fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
      await waitFor(() => expect(generate).toHaveBeenCalledWith("hi"));
    } finally {
      spy.mockRestore();
    }
  });

  it("quota exceeded: friendly inline message with used/limit and no polling", async () => {
    generate.mockResolvedValue({ message: "raw backend text", quota_exceeded: true, used: 3, limit: 3 });
    await renderPage(null);
    fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You've used 3 of 3 reports in the last 30 days.");
    expect(alert).not.toHaveTextContent("raw backend text");
    expect(status).not.toHaveBeenCalled();
  });

  it("success reloads the report", async () => {
    await renderPage(null);
    latest.mockResolvedValue(report());
    fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
    expect(await screen.findByRole("heading", { name: "2 things to work on" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate a new report" })).toBeInTheDocument();
  });

  it("backend error: friendly alert, never the raw string, old report stays visible", async () => {
    status.mockResolvedValue({ status: "error", error: "Traceback: boom" });
    const alertSpy = jest.spyOn(window, "alert").mockImplementation(() => {});
    await renderPage(report());
    fireEvent.click(screen.getByRole("button", { name: "Generate a new report" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't write your report.");
    expect(alert).not.toHaveTextContent("boom");
    expect(alertSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "2 things to work on" })).toBeInTheDocument();
    alertSpy.mockRestore();
  });

  it("request failure: friendly alert", async () => {
    generate.mockRejectedValue(new Error("network"));
    await renderPage(null);
    fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't write your report.");
  });

  it("stops after repeated status failures", async () => {
    jest.useFakeTimers();
    status.mockRejectedValue(new Error("down"));
    latest.mockResolvedValue(null);
    render(<ReportPage />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10_000);
    });
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't write your report.");
    expect(status).toHaveBeenCalledTimes(3);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20_000);
    });
    expect(status).toHaveBeenCalledTimes(3);
  });

  it("unmounting stops polling", async () => {
    jest.useFakeTimers();
    status.mockResolvedValue({ status: "generating", error: null });
    latest.mockResolvedValue(null);
    const { unmount } = render(<ReportPage />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Generate report" })[0]);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(4500);
    });
    const calls = status.mock.calls.length;
    expect(calls).toBeGreaterThanOrEqual(2);
    unmount();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(30_000);
    });
    expect(status.mock.calls.length).toBe(calls);
  });
});

describe("ReportPage quota line", () => {
  it("shows reports left", async () => {
    await renderPage(null);
    expect(screen.getByTestId("report-quota")).toHaveTextContent("2 of 3 reports left this month");
  });

  it("is hidden when unlimited or when the request fails", async () => {
    quotaApi.mockResolvedValue({ used: 5, limit: 0, remaining: null, unlimited: true });
    const { unmount } = await renderPage(null);
    expect(screen.queryByTestId("report-quota")).not.toBeInTheDocument();
    unmount();
    quotaApi.mockRejectedValue(new Error("x"));
    await renderPage(null);
    expect(screen.queryByTestId("report-quota")).not.toBeInTheDocument();
  });
});

describe("ReportPage locale note and share", () => {
  it("quietly says when the report is in another language", async () => {
    await renderPage(report({ locale: "gu" }));
    expect(screen.getByTestId("report-locale-note")).toHaveTextContent(
      "This report was written in ગુજરાતી. Generate a new one to get it in English.",
    );
  });

  it("says nothing when languages match or the report has no locale", async () => {
    const { unmount } = await renderPage(report({ locale: "en" }));
    expect(screen.queryByTestId("report-locale-note")).not.toBeInTheDocument();
    unmount();
    await renderPage(report({ locale: undefined }));
    expect(screen.queryByTestId("report-locale-note")).not.toBeInTheDocument();
  });

  it("shares the full report text without position tokens", async () => {
    const write = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText: write }, configurable: true });
    await renderPage(report());
    fireEvent.click(screen.getByRole("button", { name: /Share/ }));
    await waitFor(() => expect(write).toHaveBeenCalled());
    const text = write.mock.calls[0][0] as string;
    expect(text).toContain("ChessInt AI Coach Report");
    expect(text).toContain("You play the same line each time.");
    expect(text).toContain("Convert your advantages.");
    expect(text).not.toMatch(/\[\[pos|##/);
  });
});
