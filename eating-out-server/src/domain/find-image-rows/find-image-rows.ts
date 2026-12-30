import type { RememberedRow } from "../check-menu-rows";
import { keepRowsReadTwice } from "../keep-rows-read-twice";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";
import type { SourceLine } from "../to-source-lines";
import { createLineCheck } from "./create-line-check";

// lines は、読ませた枚から取り出せた文字。写真のように文字を取り出せないファイルでは undefined で、2回の読みだけで決める
export type ImageReading = {
  first: readonly MenuRow[];
  second: readonly MenuRow[];
  lines: readonly SourceLine[] | undefined;
};

export const findImageRows = (
  readings: readonly ImageReading[],
): { rows: MenuRow[]; rejectedRows: RememberedRow[] } => {
  const checked = readings.map(checkReading);
  const rows = checked.flatMap((reading) => reading.rows);
  const keptValues = new Set(rows.map(toValuesKey));
  const rejected = checked
    .flatMap((reading) => reading.rejected)
    .filter(({ row }) => !keptValues.has(toValuesKey(row)))
    .map(({ row, reason }): [string, RememberedRow] => [
      toKey(row),
      { name: row.name, size: row.size, reason },
    ]);
  return { rows, rejectedRows: [...new Map(rejected).values()] };
};

type CheckedReading = {
  rows: MenuRow[];
  rejected: { row: MenuRow; reason: RememberedRow["reason"] }[];
};

// 別の枚に、同じ名前で値の違う品（店内用と持ち帰り用など）が載っていることがあるので、読ませた枚の中だけで照らす
const checkReading = ({ first, second, lines }: ImageReading): CheckedReading => {
  const written = [...first, ...second];
  const readTwice = keepRowsReadTwice(first, second);
  const rows = lines === undefined ? readTwice : readTwice.filter(createLineCheck(lines, written));
  const keysReadTwice = new Set(readTwice.map(toKey));
  const keptKeys = new Set(rows.map(toKey));
  return {
    rows,
    rejected: written
      .filter((row) => !keptKeys.has(toKey(row)))
      .map((row) => ({
        row,
        reason: keysReadTwice.has(toKey(row)) ? "numbers_not_on_line" : "conflicting_values",
      })),
  };
};

const toKey = ({ name, size }: MenuRow): string =>
  JSON.stringify([toItemKey(name), size === null ? null : toItemKey(size)]);

const toValuesKey = (row: MenuRow): string =>
  JSON.stringify([toKey(row), row.kcal, row.protein, row.fat, row.carbohydrate, row.salt]);
