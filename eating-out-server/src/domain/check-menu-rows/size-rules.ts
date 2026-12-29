import { match } from "ts-pattern";
import type { HeadedCell, NumberCell } from "./create-column";
import { normalizePortion, type Portion } from "./create-portion-reader";
import { findRunOnPage } from "./find-run-on-page";
import { energyWord, removeNutrientNames } from "./heading-words";
import { findNumberCells, isNumberCell } from "./index-lines";
import { isCenteredBesideLines } from "./is-centered-beside-lines";
import { listCellsAbove } from "./list-cells-above";
import type { PlacedRow } from "./place-rows";
import {
  findAmountCells,
  findHeadedCells,
  type LineRule,
  listAmounts,
  type PlacedTable,
  type RowCheck,
} from "./placed-table";
import { toLabel } from "./to-label";

const isSizeMisplaced: RowCheck = (placed, table) => {
  const { row, line, cells } = placed;
  const { size } = row;
  if (size === null || table.labels.size.isOnLine(size, placed)) return false;
  const label = toLabel(size);
  const isColumnHeading = findNumberCells(cells, row.kcal).some((cell) => {
    const joined = listCellsAbove(line, cell)
      .map(({ text }) => text)
      .join("");
    return (
      toLabel(joined.split(energyWord).join("")).endsWith(label) ||
      listSizesAbove({ line, cell }, table).at(-1) === label
    );
  });
  const sizesOnLine = cells
    .map(({ text }) => toLabel(text))
    .filter((text) => table.sizes.has(text));
  const hasAnotherSize =
    sizesOnLine.length > 0 && !sizesOnLine.some((written) => label.includes(written));
  const isPortionHeading = (): boolean =>
    findHeadedCells(placed, { amount: row.kcal, column: table.columns.kcal })
      .map((headed) => table.readPortion(headed))
      .some(
        (portion) =>
          portion !== undefined &&
          portion.kind !== "serving" &&
          normalizePortion(size).startsWith(portion.amount),
      );
  return (
    (!isColumnHeading &&
      !isPortionHeading() &&
      (hasAnotherSize ||
        !isCenteredBesideLines(
          size,
          findRunOnPage(placed, table.placements, (other) => other.size === size),
        ))) ||
    isUnderAnotherSize(label, placed, table)
  );
};

const isUnderAnotherSize = (size: string, placed: PlacedRow, table: PlacedTable): boolean =>
  listAmounts(placed, table).some(({ amount, column }) => {
    const sizesAbove = findAmountCells(placed, amount).map((cell) => {
      const found = { line: placed.line, cell };
      return listSizesAbove(column.findHeadedCell(found) ?? found, table);
    });
    return (
      sizesAbove.length > 0 &&
      sizesAbove.every(
        (sizes) => sizes.length > 0 && !sizes.some((written) => size.includes(written)),
      )
    );
  });

const listSizesAbove = ({ line, cell }: NumberCell, { sizes }: PlacedTable): string[] =>
  listCellsAbove(line, cell)
    .map(({ text }) => toLabel(removeNutrientNames(text)))
    .filter((label) => sizes.has(label));

const isSizeOmitted: RowCheck = (placed, table) => {
  const { row, cells, label } = placed;
  if (row.size !== null) return false;
  const energies = listHeadedEnergies(placed, table);
  return (
    (table.sizesByItemName.get(toLabel(row.name)) ?? []).some((size) => label.includes(size)) ||
    cells.some(({ text }) => table.sizes.has(toLabel(text))) ||
    (energies.length > 1 &&
      findHeadedCells(placed, { amount: row.kcal, column: table.columns.kcal }).some(
        (headed) => listSizesAbove(headed, table).length > 0,
      ))
  );
};

const listHeadedEnergies = ({ line, cells }: PlacedRow, { columns }: PlacedTable) =>
  cells.filter(isNumberCell).flatMap((cell) => columns.kcal.findHeadedCell({ line, cell }) ?? []);

const isPer100: RowCheck = (placed, table) => {
  const size = normalizePortion(placed.row.size ?? "");
  const energies = listHeadedEnergies(placed, table);
  const kindsOnLine = energies.map((energy) => table.readPortion(energy)?.kind);
  const readOwnPortion = (headed: HeadedCell): Portion | undefined =>
    table.readPortion(headed, energies.findLast(({ cell }) => cell.x <= headed.cell.x)?.cell);
  const isOwn = (portion: Portion | undefined): boolean =>
    match(portion)
      .with(undefined, { kind: "serving" }, () => true)
      .with(
        { kind: "per" },
        ({ amount }) => size.includes(amount) && kindsOnLine.every((kind) => kind === "per"),
      )
      .with(
        { kind: "size" },
        ({ amount }) => size.includes(amount) && !kindsOnLine.includes("serving"),
      )
      .exhaustive();
  return listAmounts(placed, table).some((amount) => {
    const portions = findHeadedCells(placed, amount).map(readOwnPortion);
    return portions.length > 0 && !portions.some(isOwn);
  });
};

export const sizeRules: readonly LineRule[] = [
  { reason: "size_not_on_line", isBroken: isSizeMisplaced },
  { reason: "size_omitted", isBroken: isSizeOmitted },
  { reason: "amount_per_100", isBroken: isPer100 },
];
