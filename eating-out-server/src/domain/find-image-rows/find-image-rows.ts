import type { RememberedRow } from "../check-menu-rows";
import type { ImageRow } from "../image-row";
import { keepRowsReadTwice } from "../keep-rows-read-twice";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";
import { toNutrientsKey } from "../to-nutrients-key";
import { toRowLabelKey } from "../to-row-label-key";
import type { SourceLine } from "../to-source-lines";
import { isReadable, isSameExceptBrokenLetters } from "./is-same-except-broken-letters";
import { createLineCheck } from "./create-line-check";
import { tidyReading, type TwoReadings } from "./tidy-reading";

// lines は、読ませた枚から取り出せた文字。写真のように文字を取り出せないファイルでは undefined で、2回の読みだけで決める
export type ImageReading = TwoReadings & { lines: readonly SourceLine[] | undefined };

// 同じ名前で値の違う品の片方だけが残ると、残った値がもう片方の値として使われるので、どちらも残さない
export const findImageRows = (
  readings: readonly ImageReading[],
): { rows: MenuRow[]; rejectedRows: RememberedRow[] } => {
  const checked = readings.map((reading) =>
    checkReading(
      { ...tidyReading(reading), lines: reading.lines },
      readings.flatMap(({ lines }) => (lines === reading.lines ? [] : (lines ?? []))),
    ),
  );
  const readRows = checked.flatMap((reading) => reading.rows);
  const readValues = new Set(readRows.map(toValuesKey));
  const rejected = checked
    .flatMap((reading) => reading.written)
    .filter(({ row }) => !readValues.has(toValuesKey(row)));
  const rejectedLabels = [
    ...new Map(rejected.map((one) => [toRowLabelKey(one.row), one])).values(),
  ];
  const judged = readRows.map((row) => ({
    row,
    reason: rejectedLabels.find((one) => canBeSameItem(toLabel(one.row), toLabel(row)))?.reason,
  }));
  return {
    rows: judged.flatMap(({ row, reason }) => (reason === undefined ? [toMenuRow(row)] : [])),
    rejectedRows: [
      ...new Map(
        [...rejected, ...judged].flatMap(({ row, reason }): [string, RememberedRow][] =>
          reason === undefined || !isReadable(row.name)
            ? []
            : [[toRowLabelKey(row), { name: row.name, size: row.size, reason }]],
        ),
      ).values(),
    ],
  };
};

type Label = { name: string; hasSize: boolean; whole: string };

const toLabel = (row: MenuRow): Label => ({
  name: toItemKey(row.name),
  hasSize: row.size !== null,
  whole: toRowLabelKey(row),
});

// 大きさを書かずに落ちた行は、どの大きさの値だったか分からない
const canBeSameItem = (one: Label, other: Label): boolean =>
  isSameExceptBrokenLetters(one.whole, other.whole) ||
  (!(one.hasSize && other.hasSize) && isSameExceptBrokenLetters(one.name, other.name));

const toMenuRow = ({ isTakeoutOnly, ...row }: ImageRow): MenuRow =>
  isTakeoutOnly ? { ...row, section: ["持ち帰り", row.section ?? ""].join(" ").trim() } : row;

type CheckedReading = {
  rows: ImageRow[];
  // reason は、残さなかったときの理由
  written: { row: ImageRow; reason: RememberedRow["reason"] }[];
};

// 別の枚に、同じ名前で値の違う品（店内用と持ち帰り用など）が載っていることがあるので、読ませた枚の中だけで照らす
const checkReading = (
  { first, second, lines }: ImageReading,
  otherLines: readonly SourceLine[],
): CheckedReading => {
  const allRows = [...first, ...second];
  const readTwice = keepRowsReadTwice(first, second).filter(({ name }) => isReadable(name));
  const rows = lines === undefined ? readTwice : readTwice.filter(createLineCheck(lines, allRows));
  const labelsReadTwice = new Set(readTwice.map(toRowLabelKey));
  const isOnOtherPages = createLineCheck(otherLines, allRows);
  return {
    rows,
    // 頼んだ枚の外の品まで書くことがある。その品は、その枚を頼んだ読みで決める
    written: allRows
      .filter((row) => !isOnOtherPages(row) && !isSizeOmitted(row, allRows))
      .map((row) => ({
        row,
        reason: labelsReadTwice.has(toRowLabelKey(row))
          ? "numbers_not_on_line"
          : "conflicting_values",
      })),
  };
};

// 同じ名前と値の行に大きさが書いてあれば、その大きさの書き落としとみる
const isSizeOmitted = (row: ImageRow, written: readonly ImageRow[]): boolean =>
  row.size === null &&
  written.some(
    (other) =>
      other.size !== null &&
      toItemKey(other.name) === toItemKey(row.name) &&
      toNutrientsKey(other) === toNutrientsKey(row),
  );

const toValuesKey = (row: MenuRow): string => `${toRowLabelKey(row)} ${toNutrientsKey(row)}`;
