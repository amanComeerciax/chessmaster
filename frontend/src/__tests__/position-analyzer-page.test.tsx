import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

const boardArrows: unknown[][] = [];
jest.mock("@/components/TeachingBoard", () => ({
  __esModule: true,
  default: (p: { arrows?: unknown[] }) => {
    boardArrows.push(p.arrows ?? []);
    return <div data-testid="board" />;
  },
}));

const engineState = { initFails: false, best: "g1f3" as string | null };
jest.mock("@/lib/engine", () => ({
  Engine: class {
    init() {
      return engineState.initFails ? Promise.reject(new Error("no")) : Promise.resolve();
    }
    bestMove() {
      return Promise.resolve({ scoreCp: 0, bestMoveUci: engineState.best });
    }
    quit() {}
  },
}));

jest.mock("@/lib/api", () => ({
  AuthError: class AuthError extends Error {},
  api: {
    getPositionAccess: jest.fn(),
    analyzePosition: jest.fn(),
    createPremiumOrder: jest.fn(),
    verifyPremiumPayment: jest.fn(),
  },
}));
const refreshMock = jest.fn();
jest.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null, refresh: refreshMock }) }));

import PositionAnalyzerPage from "@/app/(app)/position-analyzer/page";
import { api, AuthError } from "@/lib/api";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const access = api.getPositionAccess as jest.Mock;
const analyze = api.analyzePosition as jest.Mock;

async function reachConfirm(fen = START) {
  access.mockResolvedValue({ allowed: true, reason: "own_key" });
  analyze.mockResolvedValue({ fen, notes: "" });
  const { container } = render(<PositionAnalyzerPage />);
  await screen.findByText("Upload a screenshot or photo of a position");
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["x"], "p.png", { type: "image/png" })] } });
  await screen.findByText("Confirm the position");
}

beforeEach(() => {
  boardArrows.length = 0;
  engineState.initFails = false;
  engineState.best = "g1f3";
  localStorage.clear();
  access.mockReset();
  analyze.mockReset();
  refreshMock.mockReset();
});

describe("PositionAnalyzerPage", () => {
  it("locked: paywall and BYOK options still shown", async () => {
    access.mockResolvedValue({ allowed: false, reason: "locked" });
    render(<PositionAnalyzerPage />);
    expect(await screen.findByText("This feature uses the Claude API")).toBeInTheDocument();
    expect(screen.getByText("Use your own Anthropic API key")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add key in Settings" })).toHaveAttribute("href", "/settings");
    expect(screen.getByRole("button", { name: "Upgrade — ₹149" })).toBeInTheDocument();
  });

  it("checkout failure shows a plain message, not the backend string", async () => {
    access.mockResolvedValue({ allowed: false, reason: "locked" });
    (api.createPremiumOrder as jest.Mock).mockRejectedValue(new Error("RAW 500 boom"));
    (window as unknown as { Razorpay: unknown }).Razorpay = function () {};
    render(<PositionAnalyzerPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Upgrade — ₹149" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't start the checkout");
    expect(screen.queryByText(/RAW 500/)).toBeNull();
  });

  const TOO_LARGE = "That image is too large. Choose one up to 10MB.";
  const UNREADABLE =
    "We couldn't read that image. Try a clearer screenshot or photo of the board.";
  const SERVICE = "The image reader isn't working right now. Please try again in a moment.";
  const SERVICE_OWN_KEY =
    "The image reader isn't working right now. Try again in a moment, and check your API key in Settings.";
  it.each([
    [413, "premium", TOO_LARGE],
    [422, "premium", UNREADABLE],
    [422, "own_key", UNREADABLE],
    [500, "premium", SERVICE],
    [502, "premium", SERVICE],
    [502, "own_key", SERVICE_OWN_KEY],
    [undefined, "own_key", SERVICE],
  ])("read failure %s (%s) shows its own plain message", async (status, reason, message) => {
    access.mockResolvedValue({ allowed: true, reason });
    analyze.mockRejectedValue(Object.assign(new Error("RAW backend text"), { status }));
    const { container } = render(<PositionAnalyzerPage />);
    await screen.findByText("Upload a screenshot or photo of a position");
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "p.png", { type: "image/png" })] } });
    expect((await screen.findByRole("alert")).textContent?.trim()).toBe(message);
    expect(screen.queryByText(/RAW backend/)).toBeNull();
  });

  async function pickFile(container: HTMLElement) {
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "p.png", { type: "image/png" })] } });
  }

  it("expired session while checking access: re-checks the session, no locked screen", async () => {
    access.mockRejectedValue(new AuthError("API error: 401"));
    render(<PositionAnalyzerPage />);
    await waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByText("This feature uses the Claude API")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("expired session during a read: re-checks the session, no 'service' error", async () => {
    access.mockResolvedValue({ allowed: true, reason: "premium" });
    analyze.mockRejectedValue(new AuthError("API error: 401"));
    const { container } = render(<PositionAnalyzerPage />);
    await screen.findByText("Upload a screenshot or photo of a position");
    await pickFile(container);
    await waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText(/isn't working right now/)).toBeNull();
  });

  it("premium expired (402): refreshes access, shows the locked screen with one reason line", async () => {
    access.mockResolvedValueOnce({ allowed: true, reason: "premium" });
    access.mockResolvedValueOnce({ allowed: false, reason: "locked" });
    analyze.mockRejectedValue(Object.assign(new Error("RAW backend text"), { status: 402 }));
    const { container } = render(<PositionAnalyzerPage />);
    await screen.findByText("Upload a screenshot or photo of a position");
    await pickFile(container);
    expect(await screen.findByText("This feature uses the Claude API")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Your premium access has ended");
    expect(screen.queryByText(/RAW backend/)).toBeNull();
    expect(access).toHaveBeenCalledTimes(2);
    expect(refreshMock).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Upgrade — ₹149" })).toBeInTheDocument();
  });

  it("palette: labelled by piece, >=44px, aria-pressed toggles", async () => {
    await reachConfirm();
    const knight = screen.getByRole("button", { name: "Place white knight" });
    expect(knight).toHaveAttribute("aria-pressed", "false");
    expect(knight.className).toContain("h-11");
    expect(knight.className).toContain("w-11");
    fireEvent.click(knight);
    expect(knight).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Place black queen" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Erase piece" })).toHaveAttribute("aria-pressed", "false");
  });

  it("confirm then analyze: best move sentence, green arrow, SAN under show numbers", async () => {
    await reachConfirm();
    fireEvent.click(screen.getByRole("button", { name: "Looks right — analyze" }));
    expect(await screen.findByText("Move your knight to f3.")).toBeInTheDocument();
    expect(screen.getByText("What should I play in this position?")).toBeInTheDocument();
    const last = boardArrows[boardArrows.length - 1] as { startSquare: string; endSquare: string; color: string }[];
    expect(last).toHaveLength(1);
    expect(last[0]).toMatchObject({ startSquare: "g1", endSquare: "f3" });
    expect(last[0].color).toMatch(/#22c55e/i);
    // SAN lives inside the collapsed numbers block
    expect(screen.getByText("The move in chess notation: Nf3").closest("[hidden]")).not.toBeNull();
    expect(screen.getByText("Why this move")).toBeInTheDocument();
  });

  it("engine offline: plain note, no best move", async () => {
    engineState.initFails = true;
    await reachConfirm();
    fireEvent.click(screen.getByRole("button", { name: "Looks right — analyze" }));
    expect(await screen.findByText(/The engine didn't load/)).toBeInTheDocument();
    expect(screen.queryByText("What should I play in this position?")).toBeNull();
  });

  it("game already over: says so, engine not needed", async () => {
    // fool's mate, white is mated
    await reachConfirm("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3");
    fireEvent.click(screen.getByRole("button", { name: "Looks right — analyze" }));
    await waitFor(() => expect(screen.getByText(/already checkmate/)).toBeInTheDocument());
  });

  it("no move from the engine: plain note", async () => {
    engineState.best = null;
    await reachConfirm();
    fireEvent.click(screen.getByRole("button", { name: "Looks right — analyze" }));
    expect(await screen.findByText(/couldn't find a move/)).toBeInTheDocument();
  });
});
