import type { MenuRow, NonEmpty } from "../menu-row";
import type { LabelMatcher } from "./create-label-matcher";
import { findNumberCells } from "./create-energy-check";
import { type IndexedLine, withoutDigitSeparators } from "./index-lines";
import { isCenteredBesideLines } from "./is-centered-beside-lines";
import { energyWord } from "./is-under-energy-heading";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";
import type { PlacedRow, RowPlacement } from "./place-rows";
import type { RowRejectionReason } from "./row-rejection-reason";
import { toLabel } from "./to-label";

export type PlacedTable = {
  placements: readonly RowPlacement[];
  labels: { name: LabelMatcher; size: LabelMatcher };
  itemNames: readonly string[];
  sizes: ReadonlySet<string>;
  sizesByItemName: ReadonlyMap<string, readonly string[]>;
  isEnergyLabeled: (placed: PlacedRow) => boolean;
  isWritten: (text: string) => boolean;
};

export type LineRule = {
  reason: RowRejectionReason;
  isBroken: (placed: PlacedRow, table: PlacedTable) => boolean;
};

const isNameMisplaced: LineRule["isBroken"] = (placed, table) =>
  !table.labels.name.isOnLine(placed.row.name, placed.line) &&
  !isCenteredBesideLines(
    placed.row.name,
    findRunOnPage(placed, table, (other) => other.name === placed.row.name),
  );

const isSizeMisplaced: LineRule["isBroken"] = (placed, table) => {
  const { row, line } = placed;
  const { size } = row;
  if (size === null || table.labels.size.isOnLine(size, line)) return false;
  const isColumnHeading = findNumberCells(line, row.kcal).some((cell) => {
    const headings = listCellsAbove(line.page, cell, (above) => overlapsHorizontally(above, cell));
    const joined = headings.map(({ text }) => text).join("");
    return toLabel(joined.split(energyWord).join("")).endsWith(toLabel(size));
  });
  return (
    !isColumnHeading &&
    !isCenteredBesideLines(
      size,
      findRunOnPage(placed, table, (other) => other.size === size),
    )
  );
};

const isSizeOmitted: LineRule["isBroken"] = ({ row, line }, { sizes, sizesByItemName }) =>
  row.size === null &&
  ((sizesByItemName.get(toLabel(row.name)) ?? []).some((size) => line.label.includes(size)) ||
    line.cells.some(({ text }) => sizes.has(toLabel(text))));

const isLineOfAnotherItem: LineRule["isBroken"] = ({ row, line }, { itemNames }) => {
  const own = [row.name, row.size ?? ""].map(toLabel);
  return (
    !line.label.includes(toLabel(row.name)) &&
    itemNames.some(
      (other) =>
        other.length >= shortestDistinctiveNameLength &&
        !own.some((label) => label.includes(other)) &&
        line.label.startsWith(other),
    )
  );
};

const shortestDistinctiveNameLength = 3;

const countMacronutrients = ({ protein, fat, carbohydrate }: MenuRow): number =>
  [protein, fat, carbohydrate].filter((amount) => amount !== null).length;

const areMacronutrientsPartlyOmitted: LineRule["isBroken"] = ({ row }) =>
  [1, 2].includes(countMacronutrients(row));

const areMacronutrientsOmitted: LineRule["isBroken"] = ({ row, line }) => {
  if (countMacronutrients(row) > 0) return false;
  const written = new Set([row.kcal, row.salt, ...row.others.map(({ amount }) => amount)]);
  const numbersMissingFromRow = line.cells
    .map(({ text }) => /^(\d+(?:\.\d+)?)(?:m?g|kcal)?$/iu.exec(withoutDigitSeparators(text).trim()))
    .filter((matched) => matched !== null && !written.has(Number(matched[1])));
  return numbersMissingFromRow.length >= macronutrientCount;
};

const macronutrientCount = 3;

const isEnergyUnlabeled: LineRule["isBroken"] = (placed, table) => !table.isEnergyLabeled(placed);

const isSectionUnwritten: LineRule["isBroken"] = ({ row }, { isWritten }) =>
  row.section !== null && !isWritten(row.section);

const isNutrientUnwritten: LineRule["isBroken"] = ({ row }, { isWritten }) =>
  row.others.some(({ nutrient }) => !isWritten(nutrient));

export const lineRules: readonly LineRule[] = [
  { reason: "name_not_on_line", isBroken: isNameMisplaced },
  { reason: "size_not_on_line", isBroken: isSizeMisplaced },
  { reason: "size_omitted", isBroken: isSizeOmitted },
  { reason: "line_of_another_item", isBroken: isLineOfAnotherItem },
  { reason: "macronutrients_partly_omitted", isBroken: areMacronutrientsPartlyOmitted },
  { reason: "macronutrients_omitted", isBroken: areMacronutrientsOmitted },
  { reason: "energy_not_labeled", isBroken: isEnergyUnlabeled },
  { reason: "section_not_in_table", isBroken: isSectionUnwritten },
  { reason: "nutrient_not_in_table", isBroken: isNutrientUnwritten },
];

const findRunOnPage = (
  placed: PlacedRow,
  { placements }: PlacedTable,
  isSame: (row: MenuRow) => boolean,
): NonEmpty<IndexedLine> => {
  const position = placements.findIndex(({ row }) => row === placed.row);
  const continuesRun = (other: RowPlacement): other is PlacedRow =>
    other.line?.page === placed.line.page && isSame(other.row);
  const before = takeWhile(placements.slice(0, position).toReversed(), continuesRun);
  const after = takeWhile(placements.slice(position + 1), continuesRun);
  return [placed.line, ...[...before, ...after].map(({ line }) => line)];
};

const takeWhile = <T, Kept extends T>(values: T[], keeps: (value: T) => value is Kept): Kept[] => {
  const end = values.findIndex((value) => !keeps(value));
  return values.slice(0, end === -1 ? undefined : end).filter(keeps);
};
