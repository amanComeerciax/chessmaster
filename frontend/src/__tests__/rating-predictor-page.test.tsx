/**
 * Rating predictor page: plain-language answer with a dated range, honest
 * caveat, phase tiles and a numbers disclosure. No CPL / centipawn jargon and
 * no backend English recommendations.
 */
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/rating-predictor",
}));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => <div /> }));
// jsdom has no layout or ResizeObserver: render chart parts as inert markers.
jest.mock("recharts", () => {
  const Box = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  const Mark = (name: string) => {
    const C = (props: Record<string, unknown>) => <span data-chart={name} data-y={props.y as number} />;
    return C;
  };
  return {
    __esModule: true,
    ResponsiveContainer: Box,
    ComposedChart: Box,
    CartesianGrid: Mark("grid"),
    XAxis: Mark("x"),
    YAxis: Mark("y"),
    Tooltip: Mark("tooltip"),
    Area: Mark("area"),
    Line: Mark("line"),
    ReferenceLine: Mark("milestone"),
  };
});
jest.mock("@/lib/api", () => ({ api: { getRatingPrediction: jest.fn() } }));

import RatingPredictorPage from "@/app/(app)/rating-predictor/page";
import { api } from "@/lib/api";
import type { RatingOutlook, RatingPredictionReport } from "@/lib/types";

const history = [
  { date: "2026-08-01", rating: 1100 },
  { date: "2026-09-01", rating: 1120 },
  { date: "2026-10-01", rating: 1140 },
  { date: "2026-11-01", rating: 1160 },
];
const projection = [0, 1, 2, 3, 4, 5, 6].map((k) => ({
  date: `2026-12-${String(k + 1).padStart(2, "0")}`,
  rating: 1160 + 20 * k,
  low: 1160 + 10 * k,
  high: 1160 + 30 * k,
}));

const outlook = (over: Partial<RatingOutlook> = {}): RatingOutlook => ({
  pool: { platform: "chesscom", time_class: "rapid" },
  games: 80,
  days: 120,
  current_rating: 1160,
  rate_per_month: 20,
  rate_low: 10,
  rate_high: 30,
  verdict: "on_track",
  stale: false,
  next_milestone: {
    target_rating: 1200,
    projected_date: "2027-03-02",
    date_early: "2027-02-01",
    date_late: "2027-05-01",
  },
  history,
  projection,
  monthly: [month("2026-10"), month("2026-11")],
  recent_win_rate: 54,
  ...over,
});

function month(m: string, over = {}) {
  return {
    month: m, games: 20, wins: 10, losses: 8, draws: 2, win_rate: 50,
    avg_rating: 1150, peak_rating: 1170, rating_change: 12, ...over,
  };
}

function report(over: Partial<RatingPredictionReport> = {}): RatingPredictionReport {
  return {
    trajectory: {
      current_rating: 1160, starting_rating: 1100, total_change: 60, days_tracked: 120,
      games_played: 80, rate_per_month: 15, recent_momentum: 1, peak_rating: 1170,
      valley_rating: 1090, recent_win_rate: 99,
    },
    milestones: [{ target_rating: 9999, months_away: 77, projected_date: "2099-01-01" }],
    weakness_trends: { opening_cpl: [], middlegame_cpl: [], endgame_cpl: [] },
    monthly_performance: [month("2020-01", { rating_change: 777 })],
    recommendations: ["SECRET_RECOMMENDATION_TEXT work on your CPL"],
    outlook: outlook(),
    phase_trends: [
      { phase: "opening", trend: "improving", recent_moves: 300, prior_moves: 300 },
      { phase: "middlegame", trend: "steady", recent_moves: 300, prior_moves: 300 },
      { phase: "endgame", trend: "slipping", recent_moves: 300, prior_moves: 300 },
    ],
    stuck_phase: "endgame",
    ...over,
  };
}

const forbidden = (text: string) => {
  expect(text).not.toMatch(/CPL/);
  expect(text).not.toMatch(/centipawn/i);
  expect(text).not.toMatch(/\bcp\b/);
  expect(text).not.toContain("SECRET_RECOMMENDATION_TEXT");
  expect(text).not.toContain("9999");
  expect(text).not.toContain("Rate / Month");
};

describe("RatingPredictorPage", () => {
  it("on track: dated answer, range, pool, caveat, chart, tiles, next step", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(report());
    const { container } = render(<RatingPredictorPage />);
    expect(
      await screen.findByText("At your current pace you'll reach 1200 around March 2027 in Chess.com Rapid."),
    ).toBeInTheDocument();
    expect(screen.getByTestId("range")).toHaveTextContent("Somewhere between February 2027 and May 2027.");
    expect(screen.getByTestId("caveat")).toHaveTextContent(
      "Based on 80 games over 4 months; treat as a rough guide.",
    );
    expect(screen.getByTestId("rating-chart")).toHaveTextContent("Your Chess.com Rapid rating is now 1160.");
    expect(container.querySelector('[data-chart="milestone"]')).toHaveAttribute("data-y", "1200");
    expect(container.querySelector('[data-chart="area"]')).toBeInTheDocument();

    expect(screen.getByTestId("phase-opening")).toHaveTextContent("Improving");
    expect(screen.getByTestId("phase-middlegame")).toHaveTextContent("Steady");
    expect(screen.getByTestId("phase-endgame")).toHaveTextContent("Slipping");

    expect(screen.getByRole("link", { name: /Practise endgame puzzles/ })).toHaveAttribute(
      "href",
      "/puzzles?phase=endgame",
    );
    forbidden(container.textContent ?? "");
  });

  it("open late end: 'or later' wording", async () => {
    const o = outlook();
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({ outlook: { ...o, next_milestone: { ...o.next_milestone!, date_late: null } } }),
    );
    render(<RatingPredictorPage />);
    expect(await screen.findByTestId("range")).toHaveTextContent("Could be as early as February 2027, or later.");
  });

  it("flat: says no clear change, no date, general puzzles link", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({
        outlook: outlook({ verdict: "flat", next_milestone: null }),
        stuck_phase: null,
        phase_trends: [],
      }),
    );
    const { container } = render(<RatingPredictorPage />);
    expect(
      await screen.findByText(/Your Chess.com Rapid rating has stayed about the same lately/),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("range")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Practise puzzles like these/ })).toHaveAttribute("href", "/puzzles");
    expect(screen.getByTestId("phase-opening")).toHaveTextContent("Not enough games yet");
    forbidden(container.textContent ?? "");
  });

  it("falling: says it is drifting down", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({ outlook: outlook({ verdict: "falling", next_milestone: null }) }),
    );
    const { container } = render(<RatingPredictorPage />);
    expect(
      await screen.findByText("Your Chess.com Rapid rating has been drifting down lately."),
    ).toBeInTheDocument();
    forbidden(container.textContent ?? "");
  });

  it("stale: no forecast, no caveat, history only, sync link", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({
        outlook: outlook({
          stale: true, verdict: "not_enough", rate_per_month: null, rate_low: null,
          rate_high: null, next_milestone: null, projection: [],
        }),
        stuck_phase: null,
      }),
    );
    const { container } = render(<RatingPredictorPage />);
    expect(
      await screen.findByText("You haven't played Chess.com Rapid for a while, so we can't say where your rating is heading."),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("caveat")).not.toBeInTheDocument();
    expect(screen.queryByTestId("low-data-partial")).not.toBeInTheDocument();
    expect(container.querySelector('[data-chart="area"]')).not.toBeInTheDocument();
    expect(container.querySelector('[data-chart="milestone"]')).not.toBeInTheDocument();
    expect(screen.getByTestId("rating-chart")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sync more games/ })).toHaveAttribute("href", "/games");
    forbidden(container.textContent ?? "");
  });

  it("not enough: low-data card with progress, history chart kept", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({
        outlook: outlook({
          games: 12, verdict: "not_enough", rate_per_month: null, rate_low: null,
          rate_high: null, next_milestone: null, projection: [],
        }),
        stuck_phase: null,
      }),
    );
    const { container } = render(<RatingPredictorPage />);
    expect(await screen.findByTestId("low-data-partial")).toHaveTextContent("You have 12 games. We need 20 games");
    expect(screen.getAllByRole("link", { name: /Sync more games/ })).toHaveLength(1);
    expect(screen.getByTestId("rating-chart")).toBeInTheDocument();
    expect(screen.queryByTestId("caveat")).not.toBeInTheDocument();
    forbidden(container.textContent ?? "");
  });

  it("no outlook: no-games answer and empty low-data state", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(
      report({ outlook: null, phase_trends: [], stuck_phase: null }),
    );
    render(<RatingPredictorPage />);
    expect(await screen.findByText("There are no games to forecast from yet.")).toBeInTheDocument();
    expect(screen.getByText("Nothing to show yet")).toBeInTheDocument();
  });

  it("show numbers: monthly table, no legacy CPL or milestones", async () => {
    (api.getRatingPrediction as jest.Mock).mockResolvedValue(report());
    const { container } = render(<RatingPredictorPage />);
    await screen.findByTestId("numbers");
    fireEvent.click(screen.getByRole("button", { name: "Show numbers" }));
    expect(screen.getByTestId("numbers")).toHaveTextContent("Highest weekly average");
    expect(screen.getByTestId("numbers")).toHaveTextContent("November 2026");
    expect(screen.getByTestId("numbers")).toHaveTextContent("+20 points");
    expect(screen.getByTestId("numbers")).toHaveTextContent("54%");
    expect(screen.getByTestId("numbers")).not.toHaveTextContent("January 2020");
    expect(screen.getByTestId("numbers")).not.toHaveTextContent("99%");
    forbidden(container.textContent ?? "");
  });

  it("shows a load error with retry instead of the no-games state", async () => {
    (api.getRatingPrediction as jest.Mock).mockRejectedValueOnce(new Error("boom")).mockResolvedValue(report());
    render(<RatingPredictorPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not load your rating forecast");
    expect(screen.queryByText(/no games/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/you'll reach 1200/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
