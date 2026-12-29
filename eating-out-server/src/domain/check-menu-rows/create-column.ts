import type { SourceCell } from "../source-page";
import { findSplitHeading } from "./find-split-heading";
import { type HeadingWords, isOnlyNutrientName } from "./heading-words";
import type { IndexedLine } from "./index-lines";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";

export type Heading = { start: SourceCell; text: string; textAbove: string };
export type NumberCell = { line: IndexedLine; cell: SourceCell };
type LinePosition = Pick<IndexedLine, "page" | "index">;
export type HeadedCell = NumberCell & { heading: Heading };

// 見出しの真下にある数字の列。2ページ目からのように見出しの無い所では、前のページの列の位置で決める
export type Column = {
  words: HeadingWords;
  listHeadedPlaces: (line: LinePosition) => readonly HeadedCell[];
  findHeadedCell: (found: NumberCell) => HeadedCell | undefined;
};

export const createColumn = (numberCells: readonly NumberCell[], words: HeadingWords): Column => {
  const headings = new Map(
    numberCells.map((found) => [found.cell, findClosestHeading(found, words)]),
  );
  const headed = numberCells.flatMap((found) => {
    const isOwn = (heading: Heading | undefined): heading is Heading =>
      heading !== undefined && isOwnHeading(heading, found.line, words);
    const closest = headings.get(found.cell);
    const heading = isOwn(closest) ? closest : findSplitHeading(found, words);
    return isOwn(heading) ? [{ ...found, heading }] : [];
  });
  const headedByCell = new Map(headed.map((found) => [found.cell, found]));
  const placesByPage = new Map(
    [...Map.groupBy(headed, ({ line }) => line.page)].map(([page, onPage]) => [
      page,
      listDistinctPlaces(onPage),
    ]),
  );
  const listHeadedPlaces = (line: LinePosition): readonly HeadedCell[] => {
    const page = placesByPage.has(line.page)
      ? line.page
      : headed.findLast((other) => other.line.index < line.index)?.line.page;
    return page === undefined ? [] : (placesByPage.get(page) ?? []);
  };
  return {
    words,
    listHeadedPlaces,
    findHeadedCell: ({ line, cell }) => {
      const heading = headings.get(cell);
      return (
        headedByCell.get(cell) ??
        (heading !== undefined && isOnlyNutrientName(heading.text)
          ? undefined
          : listHeadedPlaces(line).find((place) => overlapsHorizontally(place.cell, cell)))
      );
    },
  };
};

const listDistinctPlaces = (headed: readonly HeadedCell[]): HeadedCell[] =>
  [...Map.groupBy(headed, ({ cell }) => `${cell.x} ${cell.width}`).values()].flatMap(
    ([first]) => first ?? [],
  );

const isOwnHeading = (
  { start, text, textAbove }: Heading,
  { textCellsOnPage }: IndexedLine,
  { isOwn, isWholeName, continuesLongerName }: HeadingWords,
): boolean =>
  isOwn(text) &&
  !continuesLongerName(textAbove, text) &&
  (isWholeName === undefined ||
    isWholeName(start.text) ||
    !textCellsOnPage.some(
      (other) => Math.abs(other.y - start.y) < start.height && isWholeName(other.text),
    ));

const findClosestHeading = ({ line, cell }: NumberCell, words: HeadingWords): Heading | undefined =>
  [
    listCellsAbove(line, cell),
    listCellsAbove(line, cell, (above) => isSlightlyOffColumn(above, cell, line)),
  ]
    .map((cellsAbove) => findLastNutrient(cellsAbove, words))
    .filter((heading) => heading !== undefined)
    .toSorted((a, b) => b.start.y - a.start.y)[0];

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
  return start === undefined
    ? undefined
    : { start, text: readDownward(index), textAbove: cellsAbove[index - 1]?.text ?? "" };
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
