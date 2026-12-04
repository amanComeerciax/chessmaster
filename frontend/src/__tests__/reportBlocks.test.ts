import { parseBlocks, parseReport, reportToPlainText, stripTokens } from "@/lib/reportBlocks";

const types = (text: string) => parseBlocks(text).map((b) => b.type);

describe("parseBlocks", () => {
  it("recognises a position line with whitespace, bullets and backticks", () => {
    for (const line of ["[[pos:12]]", "  [[pos:12]]  ", "- [[pos:12]]", "* [[pos:12]]", "`[[pos:12]]`", " - `[[pos:12]]` "]) {
      const [b] = parseBlocks(line);
      expect(b.type).toBe("position");
      expect(b.posId).toBe(12);
    }
  });

  it("does not treat a token inside a sentence as a board; it is stripped", () => {
    const [b] = parseBlocks("You lost a knight here [[pos:7]] on move 12.");
    expect(b.type).toBe("paragraph");
    expect(b.content).toBe("You lost a knight here on move 12.");
  });

  it("strips tokens in bullets and drops lines that become empty", () => {
    const blocks = parseBlocks("- see [[pos:3]]\n- [[pos:3]] [[pos:4]]");
    expect(blocks[0]).toMatchObject({ type: "bullet", content: "- see".slice(2) });
    expect(blocks[1].type).toBe("blank");
  });

  it("keeps old FEN and backtick lines as code", () => {
    expect(types("FEN: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1\n`e4 e5`")).toEqual([
      "code",
      "code",
    ]);
  });

  it("classifies the usual markdown shapes", () => {
    expect(types("# A\n## B\n### C\n**bold**\n---\n- x\n  - y\n1. z\ntext\n")).toEqual([
      "h1", "h2", "h3", "bold-line", "hr", "bullet", "subbullet", "numbered", "paragraph", "blank",
    ]);
  });
});

describe("parseReport", () => {
  it("splits at ## headings; text before the first heading is the intro", () => {
    const r = parseReport("Hello coach.\n\n## One\nbody one\n## Two\nbody two");
    expect(r.intro.filter((b) => b.type === "paragraph").map((b) => b.content)).toEqual(["Hello coach."]);
    expect(r.sections.map((s) => s.title)).toEqual(["One", "Two"]);
    expect(r.sections[0].blocks.find((b) => b.type === "paragraph")?.content).toBe("body one");
  });

  it("treats a numbered all-bold line as a heading", () => {
    const r = parseReport("1. **Stop hanging pieces**\nCheck every move.\n2. **Study openings**:\nLearn two lines.");
    expect(r.sections.map((s) => s.title)).toEqual(["Stop hanging pieces", "Study openings"]);
    expect(r.sections[1].blocks.find((b) => b.type === "paragraph")?.content).toBe("Learn two lines.");
  });

  it("a numbered item with trailing text is still a list item", () => {
    const r = parseReport("## Plan\n1. **Do this** now\n2. Do that");
    expect(r.sections).toHaveLength(1);
    expect(r.sections[0].blocks.filter((b) => b.type === "numbered")).toHaveLength(2);
  });

  it("a leading # title with no body is dropped, not a section", () => {
    const r = parseReport("# Coaching report\n\n## One\nbody\n## Two\nmore");
    expect(r.sections.map((s) => s.title)).toEqual(["One", "Two"]);
    expect(r.intro.some((b) => b.type === "h1")).toBe(false);
    expect(JSON.stringify(r)).not.toContain("Coaching report");
  });

  it("puts position blocks inside their section and ignores unknown ones structurally", () => {
    const r = parseReport("## One\ntext\n[[pos:5]]\n- [[pos:99]]");
    expect(r.sections[0].blocks.filter((b) => b.type === "position").map((b) => b.posId)).toEqual([5, 99]);
  });

  it("an old report with FEN lines and no headings is all intro", () => {
    const r = parseReport("Some advice\nFEN: 8/8/8/8/8/8/8/8 w - - 0 1");
    expect(r.sections).toEqual([]);
    expect(r.intro.map((b) => b.type)).toEqual(["paragraph", "code"]);
  });

  it("an old report with ## headings and FEN lines keeps its code blocks", () => {
    const r = parseReport("## Openings\nFEN: 8/8/8/8/8/8/8/8 w - - 0 1\ntext");
    expect(r.sections[0].blocks.map((b) => b.type)).toEqual(["code", "paragraph"]);
  });
});

describe("stripTokens / reportToPlainText", () => {
  it("strips tokens including backticked ones", () => {
    expect(stripTokens("a `[[pos:1]]` b [[pos:2]]")).toBe("a b");
  });

  it("removes markdown and tokens, uses the labels", () => {
    const text = "# Title\n## Plan\n- **bold** and *it* `code`\n[[pos:4]]\n\n\n\nEnd [[pos:5]]";
    const out = reportToPlainText({ report_text: text }, { title: "T", meta: "M" });
    expect(out.startsWith("T\nM\n\n")).toBe(true);
    expect(out).toContain("Plan\n- bold and it code");
    expect(out).not.toMatch(/\[\[pos|[#*`]/);
    expect(out).not.toMatch(/\n{3,}/);
    expect(out.trimEnd().endsWith("End")).toBe(true);
  });
});
