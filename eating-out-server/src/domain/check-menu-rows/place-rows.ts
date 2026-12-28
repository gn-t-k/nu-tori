import type { MenuRow } from "../menu-row";
import type { SourceCell } from "../source-page";
import type { LabelMatcher } from "./create-label-matcher";
import type { IndexedLine, LineIndex } from "./index-lines";

export type RowOnLine = { row: MenuRow; line: IndexedLine };

// 左右2段の表では、cells と label は、行のうち自分の段だけを指す
export type PlacedRow = RowOnLine & { cells: SourceCell[]; label: string };
export type UnplacedRow = { row: MenuRow; line: undefined };
export type RowPlacement = PlacedRow | UnplacedRow;

export const isPlaced = <Placed extends RowOnLine>(
  placement: Placed | UnplacedRow,
): placement is Placed => placement.line !== undefined;

export const placeRows = (
  rows: readonly MenuRow[],
  index: LineIndex,
  labels: { name: LabelMatcher; size: LabelMatcher },
): (RowOnLine | UnplacedRow)[] => {
  let previousIndex = -1;
  return rows.map((row) => {
    const candidates = (index.linesByNumber.get(row.kcal) ?? []).filter(({ numbers }) =>
      hasRowNumbers(numbers, row),
    );
    const named = candidates.filter((line) => labels.name.isOnLine(row.name, line));
    const sized = named.filter((line) => row.size === null || labels.size.isOnLine(row.size, line));
    const [closest = []] = [sized, named, candidates].filter((lines) => lines.length > 0);
    const line = closest.find((candidate) => candidate.index > previousIndex) ?? closest[0];
    if (line !== undefined) previousIndex = line.index;
    return { row, line };
  });
};

export const hasRowNumbers = (
  numbers: readonly number[],
  { kcal, protein, fat, carbohydrate, salt, others }: MenuRow,
): boolean => {
  const nutritionLabelOrder = [kcal, protein, fat, carbohydrate, salt].filter(
    (amount) => amount !== null,
  );
  return (
    includesInOrder(numbers, nutritionLabelOrder) &&
    others.every(({ amount }) => numbers.includes(amount))
  );
};

export const countAmounts = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): number =>
  [kcal, protein, fat, carbohydrate, salt].filter((amount) => amount !== null).length +
  others.length;

const includesInOrder = (numbers: readonly number[], wanted: readonly number[]): boolean => {
  let from = 0;
  return wanted.every((amount) => {
    const found = numbers.indexOf(amount, from);
    from = found + 1;
    return found !== -1;
  });
};
