import type { SourceCell, SourcePage } from "../source-page";
import { type IndexedLine, withoutDigitSeparators } from "./index-lines";
import { isUnderEnergyHeading } from "./is-under-energy-heading";
import { overlapsHorizontally } from "./list-cells-above";
import type { PlacedRow } from "./place-rows";

export const createEnergyCheck = (
  placedRows: readonly PlacedRow[],
): ((placed: PlacedRow) => boolean) => {
  const headedCells = placedRows.flatMap(({ row, line }) =>
    findNumberCells(line, row.kcal)
      .filter((cell) => isUnderEnergyHeading(line, cell))
      .map((cell) => ({ cell, line })),
  );
  const cellsByPage = Map.groupBy(headedCells, ({ line }) => line.page);
  const findHeadedPageAtOrBefore = (line: IndexedLine): SourcePage | undefined =>
    cellsByPage.has(line.page)
      ? line.page
      : headedCells.findLast((headed) => headed.line.index < line.index)?.line.page;
  return ({ row, line }) => {
    if (line.cells.some(({ text }) => readAmountsInKcal(text).includes(row.kcal))) return true;
    const page = findHeadedPageAtOrBefore(line);
    const headed = page === undefined ? [] : (cellsByPage.get(page) ?? []);
    return findNumberCells(line, row.kcal).some((cell) =>
      headed.some((column) => overlapsHorizontally(cell, column.cell)),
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
