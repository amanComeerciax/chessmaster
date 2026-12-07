import fs from "fs";
import path from "path";
import { fmtDate } from "@/lib/format-date";

describe("fmtDate", () => {
  it("formats with the given locale", () => {
    const iso = "2026-03-04T10:00:00";
    expect(fmtDate(iso, "en")).toBe(new Date(iso).toLocaleDateString("en"));
    expect(fmtDate(iso, "hi")).toBe(new Date(iso).toLocaleDateString("hi"));
    expect(fmtDate(iso, "gu")).toBe(new Date(iso).toLocaleDateString("gu"));
    expect(fmtDate(new Date(iso), "de")).toBe("4.3.2026");
  });
  it("returns undefined for empty or invalid input", () => {
    expect(fmtDate(null, "en")).toBeUndefined();
    expect(fmtDate("", "en")).toBeUndefined();
    expect(fmtDate("not a date", "en")).toBeUndefined();
  });
});

describe("no locale-less date formatting in the app", () => {
  const roots = ["app", "components"].map((d) => path.join(__dirname, "..", d));
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : [],
    );
  it("every toLocaleDateString/toLocaleTimeString call passes a locale", () => {
    const bad = roots.flatMap(walk).filter((f) => /toLocale(Date|Time)String\(\s*\)/.test(fs.readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
