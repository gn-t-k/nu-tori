import type { SourceCell, SourcePage } from "../source-page";
import { type IndexedLine, withoutDigitSeparators } from "./index-lines";
import type { PlacedRow } from "./place-rows";
import { readColumnAbove } from "./read-column-above";

export const energyWord = /[(]?kcal[)]?|カロリー|エネルギー|熱量/u;

// 2ページ目から見出しの無い表がある
export const createEnergyCheck = (
  placedRows: readonly PlacedRow[],
): ((placed: PlacedRow) => boolean) => {
  const headedCells = placedRows.flatMap(({ row, line }) =>
    findNumberCells(line, row.kcal)
      .filter((cell) => energyWord.test(readColumnAbove(line.page, cell)))
      .map((cell) => ({ cell, line })),
  );
  const cellsByPage = Map.groupBy(headedCells, ({ line }) => line.page);
  const findClosestHeadedPage = (line: IndexedLine): SourcePage | undefined =>
    cellsByPage.has(line.page)
      ? line.page
      : headedCells.findLast((headed) => headed.line.index < line.index)?.line.page;
  return ({ row, line }) => {
    if (line.cells.some(({ text }) => readAmountsInKcal(text).includes(row.kcal))) return true;
    const page = findClosestHeadedPage(line);
    const headed = page === undefined ? [] : (cellsByPage.get(page) ?? []);
    return findNumberCells(line, row.kcal).some((cell) =>
      headed.some((column) => isInSameColumn(cell, column.cell)),
    );
  };
};

export const findNumberCells = ({ cells }: IndexedLine, number: number): SourceCell[] =>
  cells.filter(({ text }) => {
    const written = withoutDigitSeparators(text).trim();
    return /^\d+(?:\.\d+)?$/u.test(written) && Number(written) === number;
  });

const readAmountsInKcal = (text: string): number[] =>
  [...withoutDigitSeparators(text).matchAll(/(\d+(?:\.\d+)?)\s*kcal/giu)].map(([, amount]) =>
    Number(amount),
  );

const isInSameColumn = (a: SourceCell, b: SourceCell): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width;
