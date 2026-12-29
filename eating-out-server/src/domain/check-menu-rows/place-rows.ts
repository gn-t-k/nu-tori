import type { MenuRow } from "../menu-row";
import type { SourceCell } from "../source-page";
import type { LabelMatcher } from "./create-label-matcher";
import type { RowMatcher } from "./create-row-matcher";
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
  matchesRow: RowMatcher,
): (RowOnLine | UnplacedRow)[] => {
  let previousIndex = -1;
  return rows.map((row) => {
    const candidates = (index.linesByNumber.get(row.kcal) ?? []).filter((line) =>
      matchesRow(row, { line, numbers: line.numbers }),
    );
    const named = candidates.filter((line) => labels.name.isOnLine(row.name, line));
    const sized = named.filter((line) => row.size === null || labels.size.isOnLine(row.size, line));
    const [closest = []] = [sized, named, candidates].filter((lines) => lines.length > 0);
    const line = closest.find((candidate) => candidate.index > previousIndex) ?? closest[0];
    if (line !== undefined) previousIndex = line.index;
    return { row, line };
  });
};

export const countAmounts = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): number =>
  [kcal, protein, fat, carbohydrate, salt].filter((amount) => amount !== null).length +
  others.length;
