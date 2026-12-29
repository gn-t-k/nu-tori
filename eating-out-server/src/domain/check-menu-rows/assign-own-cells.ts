import type { SourceCell, SourcePage } from "../source-page";
import type { Column } from "./create-column";
import type { LabelMatcher } from "./create-label-matcher";
import type { NameColumn } from "./create-name-column";
import type { RowMatcher } from "./create-row-matcher";
import { findRunOnPage } from "./find-run-on-page";
import { hasKcalUnit, type IndexedLine, isValueCell, joinCells, readNumbers } from "./index-lines";
import { measureRun } from "./measure-run";
import { isPlaced, type RowOnLine, type RowPlacement, type UnplacedRow } from "./place-rows";
import { splitIntoItems } from "./split-into-items";
import { toLabel } from "./to-label";

export const assignOwnCells = (
  placements: readonly (RowOnLine | UnplacedRow)[],
  table: {
    linesByPage: ReadonlyMap<SourcePage, readonly IndexedLine[]>;
    itemNames: ReadonlySet<string>;
    nameLabels: LabelMatcher;
    energyColumn: Column;
    matchesRow: RowMatcher;
    nameColumn: NameColumn;
  },
): RowPlacement[] => {
  const findOwnCells = (placed: RowOnLine): SourceCell[] => {
    const { row, line } = placed;
    if (!table.nameLabels.isOnLine(row.name, line)) {
      const name = table.nameColumn.findCarriedName(placed);
      if (name !== undefined) return [...name.cells, ...line.cells];
    }
    const [first, ...rest] = findRunOnPage(placed, placements, ({ name }) => name === row.name);
    const { isBeside } = measureRun([first.line, ...rest.map((other) => other.line)]);
    const namesBesideLine = (table.linesByPage.get(line.page) ?? [])
      .filter((other) => other !== line && isBeside(other))
      .flatMap(({ cells }) => cells.filter(({ text }) => table.itemNames.has(toLabel(text))));
    const blocks = splitIntoItems(
      [...line.cells, ...namesBesideLine].toSorted((a, b) => a.x - b.x),
      [
        ...table.energyColumn.listHeadedPlaces(line).map(({ cell }) => cell),
        ...line.cells.filter(hasKcalUnit),
      ],
      (cells) => startsWithItemName(cells, table.itemNames),
    );
    const name = toLabel(row.name);
    const ownBlocks = blocks.filter(
      (cells) =>
        cells.some(({ text }) => toLabel(text) === name) ||
        table.nameLabels.isOnLine(row.name, { label: toLabel(joinCells(cells)) }),
    );
    const own =
      ownBlocks.find((cells) =>
        table.matchesRow(row, { line, numbers: readNumbers(joinCells(cells)) }),
      ) ?? ownBlocks[0];
    return own === undefined ? line.cells : line.cells.filter((cell) => own.includes(cell));
  };
  return placements.map((placement) => {
    if (!isPlaced(placement)) return placement;
    const cells = findOwnCells(placement);
    return { ...placement, cells, label: toLabel(joinCells(cells)) };
  });
};

const startsWithItemName = (
  cells: readonly SourceCell[],
  itemNames: ReadonlySet<string>,
): boolean => {
  const end = cells.findIndex((cell) => isValueCell(cell));
  const texts = cells.slice(0, end === -1 ? undefined : end);
  if (texts.length === 0) return false;
  const label = toLabel(joinCells(texts));
  return (
    texts.some(({ text }) => itemNames.has(toLabel(text))) ||
    [...itemNames].some(
      (name) => name.length >= shortestDistinctiveNameLength && label.includes(name),
    )
  );
};

export const shortestDistinctiveNameLength = 3;
