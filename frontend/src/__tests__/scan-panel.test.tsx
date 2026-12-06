import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import ScanPanel from "@/components/awards/ScanPanel";
import type { ScanResult } from "@/lib/awards/types";

const base = { username: null, scan: null, status: "idle" as const, progress: { months_done: 0, months_total: 0 }, error: null, onStart: jest.fn(), onClear: jest.fn() };

describe("ScanPanel", () => {
  it("shows translated progress while scanning", () => {
    render(<ScanPanel {...base} status="running" progress={{ months_done: 2, months_total: 5 }} />);
    expect(screen.getByText("Scanning games — 2/5 months")).toBeInTheDocument();
    expect(screen.getByText(/up to a minute/)).toBeInTheDocument();
  });
  it("shows the scan summary with skipped games", () => {
    const scan = { username: "hikaru", games_parsed: 1200, games_skipped: 3, truncated: false } as unknown as ScanResult;
    render(<ScanPanel {...base} status="done" scan={scan} />);
    expect(screen.getByText(/Scanned/)).toHaveTextContent("Scanned hikaru — 1200 games (3 skipped)");
    expect(screen.getByText("Clear")).toBeInTheDocument();
  });
});
