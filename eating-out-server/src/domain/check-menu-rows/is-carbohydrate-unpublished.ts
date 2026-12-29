import { normalizeName } from "../normalize-name";
import { normalizeUnits } from "../normalize-units";
import { headingWords, isOnlyNutrientName, spellOutNutrient } from "./heading-words";
import { isDash, isValueCell } from "./index-lines";
import type { PlacedRow } from "./place-rows";
import { findHeadedCells, type PlacedTable } from "./placed-table";
import { toLabel } from "./to-label";

// 糖質の列があり、炭水化物の列も、何の列か分からない数字も無い表だけを、炭水化物を公表していない表と見る
export const isCarbohydrateUnpublished = (placed: PlacedRow, table: PlacedTable): boolean => {
  const { row, line, cells } = placed;
  const { linesByPage, otherColumns, sizes, valueColumns } = table;
  const { kcal, protein, fat, salt } = valueColumns;
  const sugar = row.others.find(({ nutrient }) => toLabel(nutrient) === "糖質");
  const sugarColumn = sugar && otherColumns.get(sugar.nutrient);
  if (sugar === undefined || sugarColumn === undefined) return false;
  const sugarCells = findHeadedCells(placed, { amount: sugar.amount, column: sugarColumn });
  const isKnown = (cell: (typeof cells)[number]): boolean =>
    sizes.has(toLabel(cell.text)) ||
    [kcal, protein, fat, salt, ...otherColumns.values()].some(({ words, findHeadedCell }) => {
      const heading = findHeadedCell({ line, cell })?.heading;
      return (
        heading !== undefined &&
        !heading.textAbove.endsWith("+") &&
        (words.isWholeName?.(heading.text.replaceAll(sortButton, "")) ?? true)
      );
    });
  return (
    cells.filter((cell) => isValueCell(cell) || isDash(cell)).every(isKnown) &&
    !sugarCells.some(({ line: { page } }) =>
      (linesByPage.get(page) ?? []).some(
        ({ hasNumberCell, cells: headings }) =>
          !hasNumberCell && headings.some(({ text }) => isCarbohydrateHeading(text)),
      ),
    )
  );
};

const sortButton = /up|down|asc|desc|sort|ソート|昇順|降順|並[べび]替え|[▲▼△▽↑↓⇅]/gu;

const isCarbohydrateHeading = (text: string): boolean => {
  const label = spellOutNutrient(normalizeName(normalizeUnits(text)));
  return headingWords.carbohydrate.isOwn(label) && isOnlyNutrientName(label);
};
