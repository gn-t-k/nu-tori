import type { MenuRow } from "../menu-row";
import type { IndexedLine, LineIndex } from "./index-lines";
import type { LabelMatcher } from "./create-label-matcher";

export type PlacedRow = { row: MenuRow; line: IndexedLine };
export type RowPlacement = PlacedRow | { row: MenuRow; line: undefined };

export const placeRows = (
  rows: readonly MenuRow[],
  index: LineIndex,
  labels: { name: LabelMatcher; size: LabelMatcher },
): RowPlacement[] => {
  let previousIndex = -1;
  return rows.map((row) => {
    const candidates = findLinesInNutritionLabelOrder(row, index);
    const named = candidates.filter((line) => labels.name.isOnLine(row.name, line));
    const sized = named.filter((line) => row.size === null || labels.size.isOnLine(row.size, line));
    const [closest = []] = [sized, named, candidates].filter((lines) => lines.length > 0);
    const line = closest.find((candidate) => candidate.index > previousIndex) ?? closest[0];
    if (line !== undefined) previousIndex = line.index;
    return { row, line };
  });
};
const findLinesInNutritionLabelOrder = (
  { kcal, protein, fat, carbohydrate, salt, others }: MenuRow,
  { linesByNumber }: LineIndex,
): IndexedLine[] => {
  const nutritionLabelOrder = [kcal, protein, fat, carbohydrate, salt].filter(
    (amount) => amount !== null,
  );
  return (linesByNumber.get(kcal) ?? []).filter(
    ({ numbers }) =>
      includesInOrder(numbers, nutritionLabelOrder) &&
      others.every(({ amount }) => numbers.includes(amount)),
  );
};

const includesInOrder = (numbers: readonly number[], wanted: readonly number[]): boolean => {
  let from = 0;
  return wanted.every((amount) => {
    const found = numbers.indexOf(amount, from);
    from = found + 1;
    return found !== -1;
  });
};
