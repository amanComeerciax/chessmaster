/**
 * Engine jargon (CPL / centipawn) must not be hardcoded in page or component JSX.
 * It belongs in messages (glossary, Show numbers keys), where the words are chosen
 * per locale. Tests and comments are ignored.
 */
import fs from "fs";
import path from "path";

const SRC = path.join(__dirname, "..");
const ROOTS = [path.join(SRC, "app", "(app)"), path.join(SRC, "components")];
const JARGON = /\b(CPL|ACPL|centipawns?)\b/i;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "__tests__") continue;
      walk(p, out);
    } else if (/\.tsx$/.test(e.name) && !/\.test\.tsx$/.test(e.name)) out.push(p);
  }
  return out;
}

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/(\s)\/\/\s.*$/gm, "$1");
}

/** Hardcoded user-visible strings: JSX text nodes and common text attributes. */
function visibleStrings(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/>((?:[^<>{}]|\{[^{}]*\})+)</g)) out.push(m[1].replace(/\{[^{}]*\}/g, " "));
  for (const m of src.matchAll(/\b(?:aria-label|title|alt|placeholder|label)=(?:"([^"]*)"|\{"([^"]*)"\})/g))
    out.push(m[1] ?? m[2]);
  // Drop code that merely sits between a comparison ">" and a "<" (e.g. `cpl >= 100) ... cpl <`).
  return out.filter((s) => /[A-Za-z]/.test(s) && !/[;=]|&&|\|\|/.test(s));
}

describe("no hardcoded engine jargon in JSX", () => {
  it("finds no CPL / centipawn word in page or component text", () => {
    const hits: string[] = [];
    for (const root of ROOTS) {
      for (const file of walk(root)) {
        const src = stripComments(fs.readFileSync(file, "utf8"));
        for (const s of visibleStrings(src)) {
          if (JARGON.test(s)) hits.push(`${path.relative(SRC, file)}: ${s.trim()}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it("the scanner itself catches a hardcoded word", () => {
    const sample = stripComments("<p>Average CPL: {x}</p> {/* CPL */} // CPL\n");
    expect(visibleStrings(sample).some((s) => JARGON.test(s))).toBe(true);
    expect(visibleStrings(stripComments("<p>{t('x')}</p> {/* CPL */}"))).toEqual([]);
  });
});
