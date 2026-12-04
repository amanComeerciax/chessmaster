import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ResultBadge } from "@/components/ui/page-kit";

const hi = require("@/messages/hi.json");
const gu = require("@/messages/gu.json");

describe("ResultBadge", () => {
  it("shows translated words for win/loss/draw, raw value otherwise", () => {
    render(
      <>
        <ResultBadge result="win" />
        <ResultBadge result="loss" />
        <ResultBadge result="draw" />
        <ResultBadge result="abandoned" />
      </>,
    );
    for (const w of ["Win", "Loss", "Draw", "abandoned"]) expect(screen.getByText(w)).toBeInTheDocument();
  });
  it("hi and gu have the three result words", () => {
    for (const c of [hi, gu]) for (const k of ["win", "loss", "draw"]) expect(c.dashboard[k]).toBeTruthy();
  });
});
