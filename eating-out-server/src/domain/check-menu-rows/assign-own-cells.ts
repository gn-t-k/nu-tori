import type { SourceCell } from "../source-page";
import type { Column } from "./create-column";
import type { LabelMatcher } from "./create-label-matcher";
import { findRunOnPage } from "./find-run-on-page";
import { type IndexedLine, isNumberCell, joinCells, readNumbers } from "./index-lines";
import { measureRun } from "./measure-run";
import {
  hasRowNumbers,
  isPlaced,
  type RowOnLine,
  type RowPlacement,
  type UnplacedRow,
} from "./place-rows";
import { toLabel } from "./to-label";

export const assignOwnCells = (
  placements: readonly (RowOnLine | UnplacedRow)[],
  table: {
    lines: readonly IndexedLine[];
    itemNames: ReadonlySet<string>;
    nameLabels: LabelMatcher;
    energyColumn: Column;
  },
): RowPlacement[] => {
  const linesByPage = Map.groupBy(table.lines, ({ page }) => page);
  const findOwnCells = (placed: RowOnLine): SourceCell[] => {
    const { row, line } = placed;
    const [first, ...rest] = findRunOnPage(placed, placements, ({ name }) => name === row.name);
    const { isBeside } = measureRun([first.line, ...rest.map((other) => other.line)]);
    const namesBesideLine = (linesByPage.get(line.page) ?? [])
      .filter((other) => other !== line && isBeside(other))
      .flatMap(({ cells }) => cells.filter(({ text }) => table.itemNames.has(toLabel(text))));
    const blocks = splitIntoBlocks(
      [...line.cells, ...namesBesideLine].toSorted((a, b) => a.x - b.x),
      table.energyColumn.listHeadedCells(line).map(({ cell }) => cell),
      table.itemNames,
    );
    const name = toLabel(row.name);
    const ownBlocks = blocks.filter(
      (cells) =>
        cells.some(({ text }) => toLabel(text) === name) ||
        table.nameLabels.isOnLine(row.name, { label: toLabel(joinCells(cells)) }),
    );
    const own =
      ownBlocks.find((cells) => hasRowNumbers(readNumbers(joinCells(cells)), row)) ?? ownBlocks[0];
    return own === undefined ? line.cells : line.cells.filter((cell) => own.includes(cell));
  };
  return placements.map((placement) => {
    if (!isPlaced(placement)) return placement;
    const cells = findOwnCells(placement);
    return { ...placement, cells, label: toLabel(joinCells(cells)) };
  });
};

const splitIntoBlocks = (
  cells: readonly SourceCell[],
  energyCells: readonly SourceCell[],
  itemNames: ReadonlySet<string>,
): SourceCell[][] => {
  const blocks: SourceCell[][] = [];
  for (const [index, cell] of cells.entries()) {
    const block = blocks.at(-1);
    const start = block?.[0];
    const isBeyondEnergy =
      start !== undefined &&
      energyCells.some((energy) => start.x < energy.x && energy.x + energy.width <= cell.x);
    if (
      block === undefined ||
      (isBeyondEnergy && startsWithItemName(cells.slice(index), itemNames))
    ) {
      blocks.push([cell]);
    } else {
      block.push(cell);
    }
  }
  return blocks;
};

const startsWithItemName = (
  cells: readonly SourceCell[],
  itemNames: ReadonlySet<string>,
): boolean => {
  const end = cells.findIndex(isNumberCell);
  const texts = cells.slice(0, end === -1 ? undefined : end);
  const label = toLabel(joinCells(texts));
  return (
    texts.some(({ text }) => itemNames.has(toLabel(text))) ||
    [...itemNames].some(
      (name) => name.length >= shortestDistinctiveNameLength && label.includes(name),
    )
  );
};

export const shortestDistinctiveNameLength = 3;
