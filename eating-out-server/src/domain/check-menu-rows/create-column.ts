import type { SourceCell } from "../source-page";
import type { IndexedLine } from "./index-lines";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";
import { type HeadingWords, isOnlyNutrientName } from "./heading-words";

export type Heading = Pick<SourceCell, "text" | "y">;
export type NumberCell = { line: IndexedLine; cell: SourceCell };
export type HeadedCell = NumberCell & { heading: Heading };

// 見出しの真下にある数字の列。2ページ目からのように見出しの無い所では、前のページの列の位置で決める
export type Column = {
  listHeadedCells: (line: IndexedLine) => readonly HeadedCell[];
  findHeadedCell: (found: NumberCell) => HeadedCell | undefined;
};

export const createColumn = (numberCells: readonly NumberCell[], words: HeadingWords): Column => {
  const headings = new Map(
    numberCells.map((found) => [found.cell, findClosestHeading(found, words)]),
  );
  const headed = numberCells.flatMap((found) => {
    const heading = headings.get(found.cell);
    return heading !== undefined && words.isOwn(heading.text) ? [{ ...found, heading }] : [];
  });
  const headedByCell = new Map(headed.map((found) => [found.cell, found]));
  const headedByPage = Map.groupBy(headed, ({ line }) => line.page);
  const listHeadedCells = (line: IndexedLine): readonly HeadedCell[] => {
    const page = headedByPage.has(line.page)
      ? line.page
      : headed.findLast((other) => other.line.index < line.index)?.line.page;
    return page === undefined ? [] : (headedByPage.get(page) ?? []);
  };
  return {
    listHeadedCells,
    findHeadedCell: ({ line, cell }) => {
      const heading = headings.get(cell);
      return (
        headedByCell.get(cell) ??
        (heading !== undefined && isOnlyNutrientName(heading.text)
          ? undefined
          : listHeadedCells(line).find((headedCell) => overlapsHorizontally(headedCell.cell, cell)))
      );
    },
  };
};

const findClosestHeading = ({ line, cell }: NumberCell, words: HeadingWords): Heading | undefined =>
  [
    listCellsAbove(line, cell, (above) => overlapsHorizontally(above, cell)),
    listCellsAbove(line, cell, (above) => isSlightlyOffColumn(above, cell, line)),
  ]
    .map((cellsAbove) => findLastNutrient(cellsAbove, words))
    .filter((heading) => heading !== undefined)
    .toSorted((a, b) => b.y - a.y)[0];

const findLastNutrient = (
  cellsAbove: readonly SourceCell[],
  { isAnyNutrient }: HeadingWords,
): Heading | undefined => {
  const readDownward = (index: number): string =>
    cellsAbove
      .slice(index, index + maximumVerticalWordLength)
      .map(({ text }) => text)
      .join("");
  const index = cellsAbove.findLastIndex((_, position) => isAnyNutrient(readDownward(position)));
  const start = cellsAbove[index];
  return start === undefined ? undefined : { y: start.y, text: readDownward(index) };
};

const maximumVerticalWordLength = 8;

const isSlightlyOffColumn = (
  heading: SourceCell,
  cell: SourceCell,
  { cells }: IndexedLine,
): boolean => {
  const gap = measureGap(heading, cell);
  return (
    gap >= 0 &&
    gap < cell.height &&
    cells.every((other) => other === cell || measureGap(heading, other) > gap)
  );
};

const measureGap = (a: SourceCell, b: SourceCell): number =>
  Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width);
