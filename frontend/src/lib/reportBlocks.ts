// Pure parsing of the AI coach report (light markdown) into blocks and sections.
// No React. The page renders the blocks; reportToPlainText feeds Share.

export type BlockType =
  | "h1"
  | "h2"
  | "h3"
  | "hr"
  | "subbullet"
  | "bold-line"
  | "bullet"
  | "numbered"
  | "code"
  | "blank"
  | "paragraph"
  | "position";

export interface Block {
  type: BlockType;
  content: string;
  index: number;
  num?: number;
  /** move_analysis_id for a "position" block. */
  posId?: number;
}

export interface Section {
  id: string;
  title: string;
  blocks: Block[];
}

export interface ParsedReport {
  /** Blocks before the first heading (and a leading empty title heading). */
  intro: Block[];
  sections: Section[];
}

// A line that is only a position token: tolerates surrounding whitespace,
// a bullet marker, and backticks around the token.
const POSITION_LINE = /^\s*(?:[-*]\s+)?`?\[\[pos:(\d+)\]\]`?\s*$/;
const TOKEN = /`?\[\[pos:\d+\]\]`?/g;
const HAS_TOKEN = /\[\[pos:\d+\]\]/;
// "1. **Title**" with nothing else on the line: the prompt asks for this shape.
const NUMBERED_BOLD_HEADING = /^\s*\d+\.\s+\*\*([^*]+?)\*\*\s*:?\s*$/;

/** Removes any [[pos:<id>]] token left inside a line of text. */
export function stripTokens(text: string): string {
  return text.replace(TOKEN, "").replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/g, "");
}

export function parseBlocks(text: string): Block[] {
  return text.split("\n").map((line, i): Block => {
    const pos = line.match(POSITION_LINE);
    if (pos) return { type: "position", content: "", index: i, posId: parseInt(pos[1], 10) };

    const b = classify(line, i);
    if (!HAS_TOKEN.test(b.content)) return b;
    const content = stripTokens(b.content);
    if (content.trim() === "") return { type: "blank", content: "", index: i };
    return { ...b, content };
  });
}

function classify(line: string, i: number): Block {
  if (line.startsWith("# ")) return { type: "h1", content: line.slice(2), index: i };
  if (line.startsWith("## ")) return { type: "h2", content: line.slice(3), index: i };
  if (line.startsWith("### ")) return { type: "h3", content: line.slice(4), index: i };
  if (line.startsWith("**") && line.endsWith("**") && line.length > 4)
    return { type: "bold-line", content: line.slice(2, -2), index: i };
  if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) return { type: "hr", content: "", index: i };
  if (line.startsWith("- ") || line.startsWith("* "))
    return { type: "bullet", content: line.slice(2), index: i };
  const sub = line.match(/^\s+[-*]\s+(.*)$/);
  if (sub) return { type: "subbullet", content: sub[1], index: i };
  const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
  if (numMatch) return { type: "numbered", content: numMatch[2], index: i, num: parseInt(numMatch[1], 10) };
  if (line.startsWith("FEN:") || line.startsWith("`")) return { type: "code", content: line, index: i };
  if (line.trim() === "") return { type: "blank", content: "", index: i };
  return { type: "paragraph", content: line, index: i };
}

function sectionTitle(line: string): string | null {
  if (line.startsWith("## ")) return line.slice(3).trim();
  if (line.startsWith("# ")) return line.slice(2).trim();
  const nb = line.match(NUMBERED_BOLD_HEADING);
  return nb ? nb[1].trim() : null;
}

const hasContent = (blocks: Block[]) => blocks.some((b) => b.type !== "blank" && b.type !== "hr");

/** Splits the report at `# `, `## ` and `1. **Title**` headings. */
export function parseReport(text: string): ParsedReport {
  const lines = text.split("\n");
  const blocks = parseBlocks(text);
  const intro: Block[] = [];
  const sections: Section[] = [];
  let current: Section | null = null;

  lines.forEach((line, i) => {
    const title = sectionTitle(line);
    if (title !== null && title !== "") {
      current = { id: `section-${i}`, title: stripTokens(title), blocks: [] };
      sections.push(current);
      return;
    }
    (current ? current.blocks : intro).push(blocks[i]);
  });

  // A bare title heading ("# Coaching report") followed straight by another
  // heading is the document title, not a collapsible section.
  while (sections.length > 1 && !hasContent(sections[0].blocks) && !hasContent(intro)) {
    const first = sections.shift()!;
    intro.push({ type: "h1", content: first.title, index: -1 });
  }
  return { intro, sections };
}

export interface PlainTextLabels {
  /** First line, e.g. "ChessInt AI Coach Report". */
  title: string;
  /** Second line, e.g. "Generated 3 Dec 2026 · 120 games analysed". */
  meta: string;
}

/** Plain-text version for sharing: markdown syntax and position tokens removed. */
export function reportToPlainText(
  report: { report_text: string },
  labels: PlainTextLabels,
): string {
  const body = report.report_text
    .split("\n")
    .filter((line) => !POSITION_LINE.test(line))
    .map((line) =>
      stripTokens(line)
        .replace(/^#{1,3}\s+/, "")
        .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/, "")
        .replace(/^(\s*)[-*]\s+/, "$1- ")
        .replace(/\*\*(.*?)\*\*/g, "$1")
        .replace(/\*(.*?)\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1"),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
  return `${labels.title}\n${labels.meta}\n\n${body}`;
}
