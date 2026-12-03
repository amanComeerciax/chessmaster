/**
 * Import page: plain explanation, result in words, no raw backend strings,
 * and an "Analyze these N games" step that shares the analysis lock.
 */
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
jest.mock("@/lib/api", () => ({ api: { importPgnText: jest.fn() } }));
jest.mock("@/lib/analyze", () => ({ runAnalysis: jest.fn() }));
jest.mock("@/lib/useDataRefresh", () => ({ emitDataRefresh: jest.fn() }));

let mockUser: { lichess_username: string | null; chesscom_username: string | null } | null = {
  lichess_username: "Magnus",
  chesscom_username: null,
};
jest.mock("@/lib/auth", () => ({ useAuth: () => ({ user: mockUser }) }));

import ImportPage from "@/app/(app)/import/page";
import { api } from "@/lib/api";
import { runAnalysis } from "@/lib/analyze";
import { AnalysisBusyError } from "@/lib/analysisBusy";

const importMock = api.importPgnText as jest.Mock;
const run = runAnalysis as jest.Mock;

const paste = (text = '[Event "A"]\n1. e4 e5 *\n\n[Event "B"]\n1. d4 d5 *') => {
  fireEvent.change(screen.getByLabelText("Or paste the PGN text"), { target: { value: text } });
};
const add = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Add games" }));
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { lichess_username: "Magnus", chesscom_username: null };
});

describe("ImportPage", () => {
  it("explains PGN, shows three steps and labelled inputs", () => {
    render(<ImportPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Add games from a file" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByLabelText("Or paste the PGN text")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Choose a PGN file/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add games" })).toBeDisabled();
  });

  it("counts detected games with a plural and enables the button", () => {
    render(<ImportPage />);
    paste();
    expect(screen.getByText("2 games found")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add games" })).toBeEnabled();
  });

  it("warns that White is assumed when no account name is saved", () => {
    mockUser = { lichess_username: null, chesscom_username: null };
    render(<ImportPage />);
    expect(screen.getByText(/we assume you played White/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Settings" })).toHaveAttribute("href", "/settings");
  });

  it("reports the result in words and hides raw non-parse errors", async () => {
    importMock.mockResolvedValue({ imported: 1, skipped: 2, errors: ["Game 3: weird internal thing"] });
    render(<ImportPage />);
    paste();
    await add();
    expect(await screen.findByText("1 game added")).toBeInTheDocument();
    expect(screen.getByText("2 games skipped because they were already here")).toBeInTheDocument();
    expect(screen.getByText("1 game could not be read")).toBeInTheDocument();
    expect(screen.queryByText(/weird internal thing/)).toBeNull();
    expect(screen.queryByText("Details")).toBeNull();
  });

  it("keeps parse-error lines under a Details disclosure", async () => {
    importMock.mockResolvedValue({ imported: 0, skipped: 0, errors: ["Parse error: bad token"] });
    render(<ImportPage />);
    paste();
    await add();
    expect(await screen.findByText("No new games were added.")).toBeInTheDocument();
    const summary = screen.getByText("Details");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    expect(screen.getByText("Parse error: bad token")).toBeInTheDocument();
  });

  it("shows a plain connection message with no details when the request fails", async () => {
    importMock.mockRejectedValue(new Error("fetch failed: ECONNREFUSED"));
    render(<ImportPage />);
    paste();
    await add();
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't reach the server");
    expect(screen.queryByText(/ECONNREFUSED/)).toBeNull();
    expect(screen.queryByText("Details")).toBeNull();
    expect(screen.queryByRole("button", { name: /Analyze/ })).toBeNull();
  });

  it("offers analysis after importing, shows progress, then links to games", async () => {
    importMock.mockResolvedValue({ imported: 2, skipped: 0, errors: [] });
    let finish!: () => void;
    run.mockImplementation(
      (onProgress: (d: number, t: number) => void) =>
        new Promise<void>((res) => {
          onProgress(1, 2);
          finish = () => {
            onProgress(2, 2);
            res();
          };
        }),
    );
    render(<ImportPage />);
    paste();
    await add();
    fireEvent.click(await screen.findByRole("button", { name: /Analyze these 2 games/ }));
    expect(await screen.findByText("Analyzing… 1 of 2")).toBeInTheDocument();
    await act(async () => finish());
    expect(await screen.findByText("Analysis finished.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See your games/ })).toHaveAttribute("href", "/games");
  });

  it("says analysis is already running when the lock is held", async () => {
    importMock.mockResolvedValue({ imported: 1, skipped: 0, errors: [] });
    run.mockRejectedValue(new AnalysisBusyError());
    render(<ImportPage />);
    paste();
    await add();
    fireEvent.click(await screen.findByRole("button", { name: /Analyze this game/ }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Analysis is already running"),
    );
  });

  it("shows a plain message when analysis fails", async () => {
    importMock.mockResolvedValue({ imported: 1, skipped: 0, errors: [] });
    run.mockRejectedValue(new Error("wasm exploded"));
    render(<ImportPage />);
    paste();
    await add();
    fireEvent.click(await screen.findByRole("button", { name: /Analyze this game/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't finish the analysis");
    expect(screen.queryByText(/wasm exploded/)).toBeNull();
  });
});
