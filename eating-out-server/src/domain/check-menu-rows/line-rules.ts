import type { MenuRow } from "../menu-row";
import { normalizeName } from "../normalize-name";
import type { Column } from "./create-column";
import { shortestDistinctiveNameLength } from "./assign-own-cells";
import type { LabelMatcher } from "./create-label-matcher";
import { findRunOnPage } from "./find-run-on-page";
import {
  findNumberCells,
  type IndexedLine,
  isNumberCell,
  joinCells,
  readNumbers,
  withoutDigitSeparators,
} from "./index-lines";
import { isCenteredBesideLines } from "./is-centered-beside-lines";
import { isSectionOfAnotherRow, type SectionedTable } from "./is-section-of-another-row";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";
import {
  energyWord,
  headingWords,
  type HeadingWords,
  type Nutrient,
  toHeadingWords,
} from "./heading-words";
import { hasRowNumbers, type PlacedRow, type RowPlacement } from "./place-rows";
import { type MeasuredAmount, readMeasuredAmount } from "./read-measured-amount";
import type { RowRejectionReason } from "./row-rejection-reason";
import { toLabel } from "./to-label";

export type PlacedTable = SectionedTable & {
  lines: readonly IndexedLine[];
  placements: readonly RowPlacement[];
  labels: { name: LabelMatcher; size: LabelMatcher };
  itemNames: ReadonlySet<string>;
  sizes: ReadonlySet<string>;
  sizesByItemName: ReadonlyMap<string, readonly string[]>;
  columns: Record<Nutrient, Column>;
  otherColumns: ReadonlyMap<string, Column>;
  isWritten: (text: string) => boolean;
};

export type LineRule = {
  reason: RowRejectionReason;
  isBroken: (placed: PlacedRow, table: PlacedTable) => boolean;
};

const isOutsideOwnCells: LineRule["isBroken"] = ({ row, cells }) =>
  !hasRowNumbers(readNumbers(joinCells(cells)), row);

const isNameMisplaced: LineRule["isBroken"] = (placed, { labels, placements }) =>
  !labels.name.isOnLine(placed.row.name, placed) &&
  !isCenteredBesideLines(
    placed.row.name,
    findRunOnPage(placed, placements, (other) => other.name === placed.row.name),
  );

const isSizeMisplaced: LineRule["isBroken"] = (placed, table) => {
  const { row, line, cells } = placed;
  const { size } = row;
  if (size === null || table.labels.size.isOnLine(size, placed)) return false;
  const label = toLabel(size);
  const isColumnHeading = findNumberCells(cells, row.kcal).some((cell) => {
    const headings = listCellsAbove(line, cell, (above) => overlapsHorizontally(above, cell));
    const joined = headings.map(({ text }) => text).join("");
    return toLabel(joined.split(energyWord).join("")).endsWith(label);
  });
  return (
    !isColumnHeading &&
    !listMeasuredAmounts(placed, table).some(
      (measured) => measured !== undefined && label.startsWith(measured.amount),
    ) &&
    !isCenteredBesideLines(
      size,
      findRunOnPage(placed, table.placements, (other) => other.size === size),
    )
  );
};

const isSizeOmitted: LineRule["isBroken"] = ({ row, cells, label }, { sizes, sizesByItemName }) =>
  row.size === null &&
  ((sizesByItemName.get(toLabel(row.name)) ?? []).some((size) => label.includes(size)) ||
    cells.some(({ text }) => sizes.has(toLabel(text))));

const isLineOfAnotherItem: LineRule["isBroken"] = ({ row, label }, { itemNames }) => {
  const own = [row.name, row.size ?? ""].map(toLabel);
  return (
    !label.includes(toLabel(row.name)) &&
    [...itemNames].some(
      (other) =>
        other.length >= shortestDistinctiveNameLength &&
        !own.some((text) => text.includes(other)) &&
        label.startsWith(other),
    )
  );
};

const countMacronutrients = ({ protein, fat, carbohydrate }: MenuRow): number =>
  [protein, fat, carbohydrate].filter((amount) => amount !== null).length;

const areMacronutrientsPartlyOmitted: LineRule["isBroken"] = ({ row }) =>
  [1, 2].includes(countMacronutrients(row));

const areMacronutrientsOmitted: LineRule["isBroken"] = ({ row, cells }) => {
  if (countMacronutrients(row) > 0) return false;
  const written = new Set([row.kcal, row.salt, ...row.others.map(({ amount }) => amount)]);
  const numbersMissingFromRow = cells
    .map(({ text }) => /^(\d+(?:\.\d+)?)(?:m?g|kcal)?$/iu.exec(withoutDigitSeparators(text).trim()))
    .filter((matched) => matched !== null && !written.has(Number(matched[1])));
  return numbersMissingFromRow.length >= macronutrientCount;
};

const macronutrientCount = 3;

const isEnergyUnlabeled: LineRule["isBroken"] = ({ row, line, cells }, { columns }) =>
  !cells.some(({ text }) => readAmountsInKcal(text).includes(row.kcal)) &&
  findNumberCells(cells, row.kcal).every(
    (cell) => columns.kcal.findHeadedCell({ line, cell }) === undefined,
  );

const readAmountsInKcal = (text: string): number[] =>
  [...withoutDigitSeparators(text).matchAll(/(\d+(?:\.\d+)?)\s*kcal/giu)].map(([, amount]) =>
    Number(amount),
  );

const listMeasuredAmounts = (
  { row, line, cells }: PlacedRow,
  { columns, lines }: PlacedTable,
): (MeasuredAmount | undefined)[] =>
  findNumberCells(cells, row.kcal)
    .flatMap((cell) => columns.kcal.findHeadedCell({ line, cell }) ?? [])
    .map((headed) => readMeasuredAmount(headed, lines));

const isPerMeasuredAmount: LineRule["isBroken"] = (placed, table) => {
  const { line, cells } = placed;
  const size = toLabel(placed.row.size ?? "");
  const hasServing = (): boolean =>
    cells.filter(isNumberCell).some((cell) => {
      const headed = table.columns.kcal.findHeadedCell({ line, cell });
      return headed !== undefined && readMeasuredAmount(headed, table.lines) === undefined;
    });
  const measuredAmounts = listMeasuredAmounts(placed, table);
  return (
    measuredAmounts.length > 0 &&
    measuredAmounts.every(
      (measured) =>
        measured !== undefined &&
        !(size.includes(measured.amount) && (measured.isSize || !hasServing())),
    )
  );
};

const isUnderAnotherHeading =
  (nutrient: Exclude<Nutrient, "kcal">): LineRule["isBroken"] =>
  (placed, { columns }) => {
    const amount = placed.row[nutrient];
    return (
      amount !== null &&
      listLabels(placed, amount, columns[nutrient], headingWords[nutrient]).length === 0
    );
  };

const listOtherLabels = (
  placed: PlacedRow,
  { nutrient, amount }: MenuRow["others"][number],
  { otherColumns }: PlacedTable,
): string[] => {
  const column = otherColumns.get(nutrient);
  return column === undefined ? [] : listLabels(placed, amount, column, toHeadingWords(nutrient));
};

const isNutrientUnlabeled: LineRule["isBroken"] = (placed, table) =>
  placed.row.others.some((other) => listOtherLabels(placed, other, table).length === 0);

const isUnitDifferent: LineRule["isBroken"] = (placed, table) =>
  placed.row.others.some((other) =>
    listOtherLabels(placed, other, table).every((label) => {
      const units = readUnits(label);
      return units.length > 0 && !units.includes(toUnitKey(other.unit));
    }),
  );

const readUnits = (label: string): string[] =>
  toUnitKey(label).match(/(?<![a-z])(?:kcal|kj|mg|μg|g|ml|%)(?![a-z])/gu) ?? [];

const toUnitKey = (text: string): string => text.normalize("NFKC").toLowerCase();

const listLabels = (
  { line, cells }: PlacedRow,
  amount: number,
  column: Column,
  { isOwn }: HeadingWords,
): string[] => [
  ...cells
    .filter(({ text }) => readNumbers(text).includes(amount))
    .flatMap((cell) => {
      const headed = column.findHeadedCell({ line, cell });
      return headed === undefined ? [] : [`${headed.heading.text} ${cell.text}`];
    }),
  ...listLabeledAmounts(joinCells(cells))
    .filter((labeled) => labeled.amount === amount && isOwn(normalizeName(labeled.label)))
    .map(({ unit }) => unit),
];

const listLabeledAmounts = (text: string): { label: string; amount: number; unit: string }[] =>
  [...withoutDigitSeparators(text).matchAll(/([^\d]*)(\d+(?:\.\d+)?)(\s*[a-zμ%]*)/giu)].map(
    ([, label = "", amount, unit = ""]) => ({ label, amount: Number(amount), unit }),
  );

const isSectionUnwritten: LineRule["isBroken"] = ({ row }, { isWritten }) =>
  row.section !== null && !isWritten(row.section);

export const lineRules: readonly LineRule[] = [
  { reason: "line_of_another_item", isBroken: isOutsideOwnCells },
  { reason: "name_not_on_line", isBroken: isNameMisplaced },
  { reason: "size_not_on_line", isBroken: isSizeMisplaced },
  { reason: "size_omitted", isBroken: isSizeOmitted },
  { reason: "line_of_another_item", isBroken: isLineOfAnotherItem },
  { reason: "macronutrients_partly_omitted", isBroken: areMacronutrientsPartlyOmitted },
  { reason: "macronutrients_omitted", isBroken: areMacronutrientsOmitted },
  { reason: "energy_not_labeled", isBroken: isEnergyUnlabeled },
  { reason: "energy_per_100", isBroken: isPerMeasuredAmount },
  { reason: "protein_not_labeled", isBroken: isUnderAnotherHeading("protein") },
  { reason: "fat_not_labeled", isBroken: isUnderAnotherHeading("fat") },
  { reason: "carbohydrate_not_labeled", isBroken: isUnderAnotherHeading("carbohydrate") },
  { reason: "salt_not_labeled", isBroken: isUnderAnotherHeading("salt") },
  { reason: "section_not_in_table", isBroken: isSectionUnwritten },
  { reason: "section_of_another_row", isBroken: isSectionOfAnotherRow },
  { reason: "nutrient_not_labeled", isBroken: isNutrientUnlabeled },
  { reason: "unit_different", isBroken: isUnitDifferent },
];
