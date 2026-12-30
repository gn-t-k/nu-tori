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
  const written = readings.flatMap(({ first, second }) => [...first, ...second]);
  const readTwice = checked.flatMap((reading) => reading.readTwice);
  const rows = checked.flatMap((reading) => reading.rows);
  const keysReadTwice = new Set(readTwice.map(toKey));
  const keptKeys = new Set(rows.map(toKey));
  const rejected = written
    .filter((row) => !keptKeys.has(toKey(row)))
    .map((row): [string, RememberedRow] => [
      toKey(row),
      {
        name: row.name,
        size: row.size,
        reason: keysReadTwice.has(toKey(row)) ? "numbers_not_on_line" : "conflicting_values",
      },
    ]);
  return { rows, rejectedRows: [...new Map(rejected).values()] };
};

// 別の枚に、同じ名前で値の違う品（店内用と持ち帰り用など）が載っていることがあるので、読ませた枚の中だけで照らす
const checkReading = ({
  first,
  second,
  lines,
}: ImageReading): { readTwice: MenuRow[]; rows: MenuRow[] } => {
  const readTwice = keepRowsReadTwice(first, second);
  return {
    readTwice,
    rows:
      lines === undefined
        ? readTwice
        : readTwice.filter(createLineCheck(lines, [...first, ...second])),
  };
};

const toKey = ({ name, size }: MenuRow): string =>
  JSON.stringify([toItemKey(name), size === null ? null : toItemKey(size)]);
