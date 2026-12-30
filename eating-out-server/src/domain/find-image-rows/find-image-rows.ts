import type { RememberedRow } from "../check-menu-rows";
import { keepRowsReadTwice } from "../keep-rows-read-twice";
import { listBrokenLetters } from "../list-broken-letters";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";
import { toRowLabelKey } from "../to-row-label-key";
import type { SourceLine } from "../to-source-lines";
import { createLineCheck } from "./create-line-check";
import { createRowTidier } from "./create-row-tidier";

// lines は、読ませた枚から取り出せた文字。写真のように文字を取り出せないファイルでは undefined で、2回の読みだけで決める
export type ImageReading = {
  first: readonly MenuRow[];
  second: readonly MenuRow[];
  lines: readonly SourceLine[] | undefined;
};

// 同じ名前で値の違う品の片方だけが残ると、残った値がもう片方の値として使われるので、どちらも残さない
export const findImageRows = (
  readings: readonly ImageReading[],
): { rows: MenuRow[]; rejectedRows: RememberedRow[] } => {
  const tidy = createRowTidier(readings.flatMap(({ first, second }) => [...first, ...second]));
  const checked = readings.map(({ first, second, lines }) =>
    checkReading({ first: first.map(tidy), second: second.map(tidy), lines }, readings),
  );
  const readRows = checked.flatMap((reading) => reading.rows);
  const readValues = new Set(readRows.map(toValuesKey));
  const rejected = new Map(
    checked
      .flatMap((reading) => reading.written)
      .filter(({ row }) => !readValues.has(toValuesKey(row)))
      .map(({ row, reason }): [string, RememberedRow] => [
        toRowLabelKey(row),
        { name: row.name, size: row.size, reason },
      ]),
  );
  const rejectedNames = Map.groupBy(rejected.values(), ({ name }) => toItemKey(name));
  // 大きさを書かずに落ちた行は、どの大きさの値だったか分からない
  const isRejected = (row: MenuRow): boolean =>
    rejected.has(toRowLabelKey(row)) ||
    (rejectedNames.get(toItemKey(row.name)) ?? []).some(
      ({ size }) => size === null || row.size === null,
    );
  return {
    rows: readRows.filter((row) => !isRejected(row)),
    rejectedRows: [...rejected.values()],
  };
};

type CheckedReading = {
  rows: MenuRow[];
  // reason は、残さなかったときの理由
  written: { row: MenuRow; reason: RememberedRow["reason"] }[];
};

// 別の枚に、同じ名前で値の違う品（店内用と持ち帰り用など）が載っていることがあるので、読ませた枚の中だけで照らす
const checkReading = (
  { first, second, lines }: ImageReading,
  readings: readonly ImageReading[],
): CheckedReading => {
  const allRows = [...first, ...second];
  const readTwice = keepRowsReadTwice(first, second).filter(
    ({ name }) => listBrokenLetters(name).length === 0,
  );
  const rows = lines === undefined ? readTwice : readTwice.filter(createLineCheck(lines, allRows));
  const keysReadTwice = new Set(readTwice.map(toRowLabelKey));
  const isOnOtherPages = createLineCheck(
    readings.flatMap((other) => (other.lines === lines ? [] : (other.lines ?? []))),
    allRows,
  );
  return {
    rows,
    // 頼んだ枚の外の品まで書くことがある。その品は、その枚を頼んだ読みで決める
    written: allRows
      .filter((row) => !isOnOtherPages(row))
      .map((row) => ({
        row,
        reason: keysReadTwice.has(toRowLabelKey(row))
          ? "numbers_not_on_line"
          : "conflicting_values",
      })),
  };
};

const toValuesKey = (row: MenuRow): string =>
  JSON.stringify([toRowLabelKey(row), row.kcal, row.protein, row.fat, row.carbohydrate, row.salt]);
