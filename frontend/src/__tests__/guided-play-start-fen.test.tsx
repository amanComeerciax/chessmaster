import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";

const boardProps: { position?: string; boardOrientation?: string }[] = [];
jest.mock("react-chessboard", () => ({
  Chessboard: (p: { options: { position: string; boardOrientation: string } }) => {
    boardProps.push(p.options);
    return <div data-testid="board" />;
  },
}));
jest.mock("@/lib/engine", () => ({
  Engine: class {
    init() { return Promise.reject(new Error("no engine")); }
    quit() {}
  },
}));

import GuidedPlay, { validStartFen } from "@/components/lessons/GuidedPlay";

// White K+R vs black K; black to move, user plays white -> bot (black) must move first.
const BLACK_TO_MOVE = "4k3/8/8/8/8/8/4R3/4K3 b - - 0 1";
const WHITE_TO_MOVE = "4k3/8/8/8/8/8/4R3/4K3 w - - 0 1";

beforeEach(() => { boardProps.length = 0; });

describe("validStartFen", () => {
  it("accepts a real FEN and rejects junk", () => {
    expect(validStartFen(WHITE_TO_MOVE)).toBe(WHITE_TO_MOVE);
    expect(validStartFen("not a fen")).toBeNull();
    expect(validStartFen(undefined)).toBeNull();
  });
});

describe("GuidedPlay startFen", () => {
  it("default: shows the opening picker", () => {
    render(<GuidedPlay />);
    expect(screen.getByText("Opening")).toBeInTheDocument();
    expect(screen.queryByTestId("custom-start-note")).toBeNull();
  });

  it("invalid FEN falls back to the opening picker", () => {
    render(<GuidedPlay startFen="garbage" />);
    expect(screen.getByText("Opening")).toBeInTheDocument();
  });

  it("starts from the given position, oriented to playerColor", async () => {
    render(<GuidedPlay startFen={WHITE_TO_MOVE} playerColor="white" />);
    expect(screen.getByTestId("custom-start-note")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start playing" }));
    await screen.findByTestId("board");
    expect(boardProps[boardProps.length - 1].position).toBe(WHITE_TO_MOVE);
    expect(boardProps[boardProps.length - 1].boardOrientation).toBe("white");
  });

  it("makes the bot move first when it is the bot's turn", async () => {
    render(<GuidedPlay startFen={BLACK_TO_MOVE} playerColor="white" />);
    fireEvent.click(screen.getByRole("button", { name: "Start playing" }));
    await waitFor(() => {
      const last = boardProps[boardProps.length - 1];
      expect(last.position).toBeDefined();
      expect(last.position).not.toBe(BLACK_TO_MOVE);
      expect(last.position!.split(" ")[1]).toBe("w");
    });
  });

  it("playerColor black orients the board for black", async () => {
    render(<GuidedPlay startFen={BLACK_TO_MOVE} playerColor="black" />);
    fireEvent.click(screen.getByRole("button", { name: "Start playing" }));
    await screen.findByTestId("board");
    expect(boardProps[boardProps.length - 1].boardOrientation).toBe("black");
    expect(boardProps[boardProps.length - 1].position).toBe(BLACK_TO_MOVE);
  });
});
