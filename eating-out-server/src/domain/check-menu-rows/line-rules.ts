import type { MenuRow } from "../menu-row";
import { normalizeName } from "../normalize-name";
import { normalizeUnits } from "../normalize-units";
import { shortestDistinctiveNameLength } from "./assign-own-cells";
import { findOwnCard } from "./find-own-card";
import { findRunOnPage } from "./find-run-on-page";
import { type Nutrient, spellOutNutrient } from "./heading-words";
import { findNumberCells, joinCells, readNumbers, withoutDigitSeparators } from "./index-lines";
import { isCarbohydrateUnpublished } from "./is-carbohydrate-unpublished";
import { isCenteredBesideLines } from "./is-centered-beside-lines";
import { isSectionOfAnotherRow } from "./is-section-of-another-row";
import type { PlacedRow } from "./place-rows";
import {
  type ColumnAmount,
  findHeadedCells,
  type LineRule,
  type PlacedTable,
  type RowCheck,
} from "./placed-table";
import { sizeRules } from "./size-rules";
import { toLabel } from "./to-label";

const isOutsideOwnCells: RowCheck = ({ row, line, cells }, { matchesRow }) =>
  !matchesRow(row, { line, numbers: readNumbers(joinCells(cells)) });

const isOutsideOwnCard: RowCheck = ({ row, line, cells }, { itemNames, matchesRow }) => {
  const own = findOwnCard(row, { cells, itemNames });
  return (
    own !== undefined &&
    !matchesRow(row, { line, numbers: readNumbers(joinCells([own.card, ...own.besideCells])) })
  );
};

const isWholeInOwnCard: RowCheck = ({ row, line, cells }, { itemNames, matchesRow }) => {
  const own = findOwnCard(row, { cells, itemNames });
  return own !== undefined && matchesRow(row, { line, numbers: readNumbers(own.card.text) });
};

const isNameMisplaced: RowCheck = (placed, table) =>
  !table.labels.name.isOnLine(placed.row.name, placed) &&
  !isWholeInOwnCard(placed, table) &&
  (table.ownerFinder.isOwnedByOthers(placed) ||
    !isCenteredBesideLines(
      placed.row.name,
      findRunOnPage(placed, table.placements, (other) => other.name === placed.row.name),
    ));

const isLineOfAnotherItem: RowCheck = ({ row, label }, { itemNames }) => {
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

const areMacronutrientsPartlyOmitted: RowCheck = (placed, table) => {
  const { protein, fat, carbohydrate } = placed.row;
  const isOnlyCarbohydrateOmitted = protein !== null && fat !== null && carbohydrate === null;
  return (
    [1, 2].includes(countMacronutrients(placed.row)) &&
    !(isOnlyCarbohydrateOmitted && isCarbohydrateUnpublished(placed, table))
  );
};

const areMacronutrientsOmitted: RowCheck = ({ row, cells }) => {
  if (countMacronutrients(row) > 0) return false;
  const written = new Set([row.kcal, row.salt, ...row.others.map(({ amount }) => amount)]);
  const numbersMissingFromRow = cells
    .map(({ text }) => /^(\d+(?:\.\d+)?)(?:m?g|kcal)?$/iu.exec(withoutDigitSeparators(text).trim()))
    .filter((matched) => matched !== null && !written.has(Number(matched[1])));
  return numbersMissingFromRow.length >= macronutrientCount;
};

const macronutrientCount = 3;

const isEnergyUnlabeled: RowCheck = ({ row, line, cells }, { columns }) =>
  !cells.some(({ text }) => readAmountsInKcal(text).includes(row.kcal)) &&
  findNumberCells(cells, row.kcal).every(
    (cell) => columns.kcal.findHeadedCell({ line, cell }) === undefined,
  );

const readAmountsInKcal = (text: string): number[] =>
  [...withoutDigitSeparators(text).matchAll(/(\d+(?:\.\d+)?)\s*kcal/giu)].map(([, amount]) =>
    Number(amount),
  );

const isUnderAnotherHeading =
  (nutrient: Exclude<Nutrient, "kcal">): RowCheck =>
  (placed, { columns }) => {
    const amount = placed.row[nutrient];
    return (
      amount !== null && listLabels(placed, { amount, column: columns[nutrient] }).length === 0
    );
  };

const listOtherLabels = (
  placed: PlacedRow,
  { nutrient, amount }: MenuRow["others"][number],
  { otherColumns }: PlacedTable,
): string[] => {
  const column = otherColumns.get(nutrient);
  return column === undefined ? [] : listLabels(placed, { amount, column });
};

const isNutrientUnlabeled: RowCheck = (placed, table) =>
  placed.row.others.some((other) => listOtherLabels(placed, other, table).length === 0);

const isUnitDifferent: RowCheck = (placed, table) =>
  placed.row.others.some((other) =>
    listOtherLabels(placed, other, table).every((label) => {
      const units = readUnits(label, other.nutrient);
      return units.length > 0 && !units.includes(toUnitKey(other.unit));
    }),
  );

const readUnits = (label: string, nutrient: string): string[] =>
  toUnitKey(label)
    .replace(normalizeName(nutrient), " ")
    .match(/(?<![a-zμ])(?:kcal|kj|mg|μg|g|ml|%)(?![a-z])/gu) ?? [];

const toUnitKey = (text: string): string => normalizeUnits(text).toLowerCase();

const listLabels = (placed: PlacedRow, { amount, column }: ColumnAmount): string[] => [
  ...findHeadedCells(placed, { amount, column }).map(
    ({ heading, cell }) => `${heading.text} ${cell.text}`,
  ),
  ...listLabeledAmounts(joinCells(placed.cells))
    .filter((labeled) => labeled.amount === amount && labeled.names.some(column.words.isOwn))
    .map(({ unit }) => unit),
];

const listLabeledAmounts = (text: string): { names: string[]; amount: number; unit: string }[] =>
  [...withoutDigitSeparators(text).matchAll(labeledAmount)].map(
    ([, label = "", amount, unit = ""]) => {
      const lastWord = normalizeName(/[^\s、,/|(]*[\s:]*$/u.exec(label)?.[0] ?? "");
      return {
        names: [normalizeName(label), spellOutNutrient(lastWord.replace(/:$/u, ""))],
        amount: Number(amount),
        unit,
      };
    },
  );

const labeledAmount = /([^\d]*)(\d+(?:\.\d+)?)(\s*(?:kcal|kj|m?g|μg|ml|%))?/giu;

const isSectionUnwritten: RowCheck = ({ row }, { isWritten }) =>
  row.section !== null && !isWritten(row.section);

export const lineRules: readonly LineRule[] = [
  { reason: "line_of_another_item", isBroken: isOutsideOwnCells },
  { reason: "line_of_another_item", isBroken: isOutsideOwnCard },
  { reason: "name_not_on_line", isBroken: isNameMisplaced },
  ...sizeRules,
  { reason: "line_of_another_item", isBroken: isLineOfAnotherItem },
  { reason: "macronutrients_partly_omitted", isBroken: areMacronutrientsPartlyOmitted },
  { reason: "macronutrients_omitted", isBroken: areMacronutrientsOmitted },
  { reason: "energy_not_labeled", isBroken: isEnergyUnlabeled },
  { reason: "protein_not_labeled", isBroken: isUnderAnotherHeading("protein") },
  { reason: "fat_not_labeled", isBroken: isUnderAnotherHeading("fat") },
  { reason: "carbohydrate_not_labeled", isBroken: isUnderAnotherHeading("carbohydrate") },
  { reason: "salt_not_labeled", isBroken: isUnderAnotherHeading("salt") },
  { reason: "section_not_in_table", isBroken: isSectionUnwritten },
  { reason: "section_of_another_row", isBroken: isSectionOfAnotherRow },
  { reason: "nutrient_not_labeled", isBroken: isNutrientUnlabeled },
  { reason: "unit_different", isBroken: isUnitDifferent },
];
