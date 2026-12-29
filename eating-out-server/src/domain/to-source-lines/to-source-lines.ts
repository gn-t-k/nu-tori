import type { SourceCell, SourcePage } from "../source-page";

export type SourceLine = {
  page: SourcePage;
  y: number;
  height: number;
  cells: SourceCell[];
  text: string;
};

export const toSourceLines = (pages: readonly SourcePage[]): SourceLine[] =>
  pages.map(removeInvisibleCharacters).flatMap((page) =>
    groupByBaseline(page.cells).map(({ y, height, cells }) => {
      const joined = joinTouchingCells(cells.toSorted((a, b) => a.x - b.x));
      return { page, y, height, cells: joined, text: writeLine(joined) };
    }),
  );

const removeInvisibleCharacters = ({ cells }: SourcePage): SourcePage => ({
  cells: cells
    .map((cell) => ({ ...cell, text: cell.text.replaceAll(invisibleCharacter, "") }))
    .filter(({ text }) => text !== ""),
});

const invisibleCharacter = /\p{Variation_Selector}|[\u200B-\u200D\u2060\uFEFF]/gu;

type Baseline = { y: number; height: number; cells: SourceCell[] };

const groupByBaseline = (cells: readonly SourceCell[]): Baseline[] => {
  const lines: Baseline[] = [];
  for (const cell of cells.toSorted((a, b) => a.y - b.y || a.x - b.x)) {
    const line = lines.at(-1);
    if (line !== undefined && cell.y - line.y < Math.min(line.height, cell.height) * 0.5) {
      line.cells.push(cell);
    } else {
      lines.push({ y: cell.y, height: cell.height, cells: [cell] });
    }
  }
  return lines;
};

const joinTouchingCells = (cells: readonly SourceCell[]): SourceCell[] => {
  const joined: SourceCell[] = [];
  for (const cell of cells) {
    const before = joined.at(-1);
    if (before !== undefined && Math.abs(gapBetween(before, cell)) <= cell.height * touchingGap) {
      joined[joined.length - 1] = {
        ...before,
        text: before.text + cell.text,
        width: Math.max(before.x + before.width, cell.x + cell.width) - before.x,
      };
    } else {
      joined.push(cell);
    }
  }
  return joined;
};

const writeLine = (cells: readonly SourceCell[]): string =>
  cells.reduce((text, cell, index) => {
    const before = cells[index - 1];
    if (before === undefined) return cell.text;
    const isNextColumn = gapBetween(before, cell) > cell.height * columnGap;
    return `${text}${isNextColumn ? "   " : " "}${cell.text}`;
  }, "");

const gapBetween = (left: SourceCell, right: SourceCell): number => right.x - (left.x + left.width);

const touchingGap = 0.15;
export const columnGap = 0.8;
