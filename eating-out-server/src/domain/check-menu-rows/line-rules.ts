import type { MenuRow } from "../menu-row";
import { normalizeName } from "../normalize-name";
import { shortestDistinctiveNameLength } from "./assign-own-cells";
import { findRunOnPage } from "./find-run-on-page";
import {
  headingWords,
  type HeadingWords,
  type Nutrient,
  spellOutNutrient,
  toHeadingWords,
} from "./heading-words";
import { findNumberCells, joinCells, readNumbers, withoutDigitSeparators } from "./index-lines";
import { isCenteredBesideLines } from "./is-centered-beside-lines";
import { isSectionOfAnotherRow } from "./is-section-of-another-row";
import { hasRowNumbers, type PlacedRow } from "./place-rows";
import {
  type ColumnAmount,
  findHeadedCells,
  type LineRule,
  type PlacedTable,
  type RowCheck,
} from "./placed-table";
import { sizeRules } from "./size-rules";
import { toLabel } from "./to-label";

const isOutsideOwnCells: RowCheck = ({ row, cells }) =>
  !hasRowNumbers(readNumbers(joinCells(cells)), row);

const isNameMisplaced: RowCheck = (placed, { labels, placements }) =>
  !labels.name.isOnLine(placed.row.name, placed) &&
  !isCenteredBesideLines(
    placed.row.name,
    findRunOnPage(placed, placements, (other) => other.name === placed.row.name),
  );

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

const areMacronutrientsPartlyOmitted: RowCheck = ({ row }) =>
  [1, 2].includes(countMacronutrients(row));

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
      amount !== null &&
      listLabels(placed, { amount, column: columns[nutrient] }, headingWords[nutrient]).length === 0
    );
  };

const listOtherLabels = (
  placed: PlacedRow,
  { nutrient, amount }: MenuRow["others"][number],
  { otherColumns }: PlacedTable,
): string[] => {
  const column = otherColumns.get(nutrient);
  return column === undefined
    ? []
    : listLabels(placed, { amount, column }, toHeadingWords(nutrient));
};

const isNutrientUnlabeled: RowCheck = (placed, table) =>
  placed.row.others.some((other) => listOtherLabels(placed, other, table).length === 0);

const isUnitDifferent: RowCheck = (placed, table) =>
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
  placed: PlacedRow,
  { amount, column }: ColumnAmount,
  { isOwn }: HeadingWords,
): string[] => [
  ...findHeadedCells(placed, { amount, column }).map(
    ({ heading, cell }) => `${heading.text} ${cell.text}`,
  ),
  ...listLabeledAmounts(joinCells(placed.cells))
    .filter((labeled) => labeled.amount === amount && labeled.names.some(isOwn))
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
