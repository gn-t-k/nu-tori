import type { MenuRow } from "../menu-row";
import type { Column } from "./create-column";
import type { Nutrient } from "./heading-words";
import { type IndexedLine, isValueCell } from "./index-lines";

export type RowMatcher = (
  row: MenuRow,
  written: { line: IndexedLine; numbers: readonly number[] },
) => boolean;

export const createRowMatcher = (columns: Readonly<Record<Nutrient, Column>>): RowMatcher => {
  const knownOrders = new Map<IndexedLine, readonly Nutrient[]>();
  const readHeadedOrder = (line: IndexedLine): readonly Nutrient[] => {
    const order = knownOrders.get(line) ?? [
      ...new Set(line.cells.filter(isValueCell).flatMap((cell) => readOnlyNutrient(line, cell))),
    ];
    knownOrders.set(line, order);
    return order;
  };
  const readOnlyNutrient = (line: IndexedLine, cell: IndexedLine["cells"][number]): Nutrient[] => {
    const headed = nutritionLabelOrder.filter(
      (nutrient) => columns[nutrient].findHeadedCell({ line, cell }) !== undefined,
    );
    return headed.length === 1 ? headed : [];
  };
  return (row, { line, numbers }) =>
    row.others.every(({ amount }) => numbers.includes(amount)) &&
    (includesInOrder(numbers, row, nutritionLabelOrder) ||
      includesInOrder(numbers, row, readHeadedOrder(line)));
};

const nutritionLabelOrder = [
  "kcal",
  "protein",
  "fat",
  "carbohydrate",
  "salt",
] as const satisfies readonly Nutrient[];

const includesInOrder = (
  numbers: readonly number[],
  row: MenuRow,
  order: readonly Nutrient[],
): boolean => {
  if (nutritionLabelOrder.some((nutrient) => row[nutrient] !== null && !order.includes(nutrient))) {
    return false;
  }
  let from = 0;
  return order.every((nutrient) => {
    const amount = row[nutrient];
    if (amount === null) return true;
    const found = numbers.indexOf(amount, from);
    from = found + 1;
    return found !== -1;
  });
};
