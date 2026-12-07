/** GameFilterBar: translated labels, option values and behaviour unchanged. */
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import GameFilterBar from "@/components/GameFilterBar";

const en = require("@/messages/en.json");
const hi = require("@/messages/hi.json");
const gu = require("@/messages/gu.json");

describe("GameFilterBar", () => {
  it("renders labels from the catalog, brand names untouched, values unchanged", () => {
    render(<GameFilterBar filters={{}} onChange={() => {}} />);
    const platform = screen.getByLabelText("Filter by platform") as HTMLSelectElement;
    const tc = screen.getByLabelText("Filter by time control") as HTMLSelectElement;
    expect(Array.from(platform.options).map((o) => [o.value, o.text])).toEqual([
      ["", "All platforms"],
      ["chesscom", "Chess.com"],
      ["lichess", "Lichess"],
    ]);
    expect(Array.from(tc.options).map((o) => o.value)).toEqual([
      "", "bullet", "blitz", "rapid", "classical", "daily",
    ]);
    expect(screen.getByRole("option", { name: "Blitz" })).toBeInTheDocument();
  });

  it("still reports filter changes with raw values", () => {
    const onChange = jest.fn();
    render(<GameFilterBar filters={{ platform: "lichess" }} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Filter by time control"), { target: { value: "rapid" } });
    expect(onChange).toHaveBeenCalledWith({ platform: "lichess", time_class: "rapid" });
    fireEvent.change(screen.getByLabelText("Filter by platform"), { target: { value: "" } });
    expect(onChange).toHaveBeenLastCalledWith({ platform: undefined });
  });

  it("hi and gu catalogs translate every filters key", () => {
    for (const cat of [hi, gu]) {
      expect(Object.keys(cat.filters)).toEqual(Object.keys(en.filters));
      for (const k of Object.keys(en.filters)) {
        expect(cat.filters[k]).toBeTruthy();
        expect(cat.filters[k]).not.toBe(en.filters[k]);
      }
    }
    expect(hi.filters.blitz).toBe("ब्लिट्ज़");
    expect(gu.filters.bullet).toBe("બુલેટ");
  });
});
