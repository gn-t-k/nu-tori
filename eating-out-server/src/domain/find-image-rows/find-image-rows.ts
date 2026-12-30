import type { RememberedRow } from "../check-menu-rows";
import { keepRowsReadTwice } from "../keep-rows-read-twice";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";
import type { SourceLine } from "../to-source-lines";
import { createLineCheck } from "./create-line-check";

export type ImageReading = { first: readonly MenuRow[]; second: readonly MenuRow[] };

// lines は、画像として読ませた PDF から取り出せた文字。写真のように無ければ、2回の読みだけで決める
export const findImageRows = (
  readings: readonly ImageReading[],
  lines: readonly SourceLine[],
): { rows: MenuRow[]; rejectedRows: RememberedRow[] } => {
  const readTwice = readings.flatMap(({ first, second }) => keepRowsReadTwice(first, second));
  const written = readings.flatMap(({ first, second }) => [...first, ...second]);
  const isOnLines = createLineCheck(lines, written);
  const rows = readTwice.filter((row) => lines.length === 0 || isOnLines(row));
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

const toKey = ({ name, size }: MenuRow): string =>
  JSON.stringify([toItemKey(name), size === null ? null : toItemKey(size)]);
