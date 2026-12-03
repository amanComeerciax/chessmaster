/** Export page: plain-language wording, avg loss in pawns, inline failures. */
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("@/lib/api", () => ({ api: { getExportSummary: jest.fn() } }));
jest.mock("@/components/GameFilterBar", () => ({ __esModule: true, default: () => null }));

import ExportPage from "@/app/(app)/export/page";
import { api } from "@/lib/api";

const getSummary = api.getExportSummary as jest.Mock;

const summary = (over: Record<string, unknown> = {}) => ({
  total_games: 12,
  win_rate: 55,
  current_rating: 1500,
  games_analyzed: 10,
  wins: 6,
  losses: 4,
  draws: 2,
  peak_rating: 1620,
  avg_cpl: 37.5,
  total_blunders: 9,
  date_range: { from: "2026-01-02T10:00:00", to: "2026-03-04T10:00:00" },
  ...over,
});

let openSpy: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  openSpy = jest.spyOn(window, "open").mockReturnValue({} as Window);
});
afterEach(() => openSpy.mockRestore());

describe("ExportPage", () => {
  it("uses plain words and shows average loss in pawns, numbers still visible", async () => {
    getSummary.mockResolvedValue(summary());
    render(<ExportPage />);
    expect(await screen.findByText("Average loss per move")).toBeInTheDocument();
    expect(screen.getByText("0.38 pawns")).toBeInTheDocument();
    expect(screen.getByText("6W / 4L / 2D")).toBeInTheDocument();
    expect(screen.getByText("1620")).toBeInTheDocument();
    expect(screen.queryByText(/CPL|centipawn|classification/i)).toBeNull();
    expect(screen.getByText("Move-by-move spreadsheet")).toBeInTheDocument();
  });

  it("downloads without changing the CSV endpoint", async () => {
    getSummary.mockResolvedValue(summary());
    render(<ExportPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Download: Move-by-move spreadsheet/ }));
    expect(openSpy).toHaveBeenCalledWith(expect.stringMatching(/\/export\/analysis\/csv$/), "_blank");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows an inline message when the browser blocks the download", async () => {
    getSummary.mockResolvedValue(summary());
    openSpy.mockReturnValue(null);
    render(<ExportPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Download: Games spreadsheet/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The download didn't start");
  });

  it("shows a plain inline message with retry when the summary fails to load", async () => {
    getSummary.mockRejectedValueOnce(new Error("HTTP 500 raw"));
    getSummary.mockResolvedValueOnce(summary());
    render(<ExportPage />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("We couldn't load your export summary");
    expect(screen.queryByText(/HTTP 500/)).toBeNull();
    expect(screen.queryByText("Nothing to export yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByText("0.38 pawns")).toBeInTheDocument();
  });

  it("shows the empty state when there are no games", async () => {
    getSummary.mockResolvedValue(summary({ total_games: 0 }));
    render(<ExportPage />);
    expect(await screen.findByText("Nothing to export yet")).toBeInTheDocument();
  });
});
