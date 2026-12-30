import type { RememberedRow } from "../check-menu-rows";
import type { ImageRow } from "../image-row";
import { keepRowsReadTwice } from "../keep-rows-read-twice";
import type { MenuRow } from "../menu-row";
import { takeoutSection } from "../takeout-section";
import { toItemKey } from "../to-item-key";
import { toNutrientsKey } from "../to-nutrients-key";
import { toRowLabelKey } from "../to-row-label-key";
import type { SourceLine } from "../to-source-lines";
import {
  isMostlyReadable,
  isReadable,
  isSameExceptBrokenLetters,
  maskBrokenLetters,
} from "./is-same-except-broken-letters";
import { createLineCheck } from "./create-line-check";
import { tidyReading, type TwoReadings } from "./tidy-reading";

// lines は、読ませた枚から取り出せた文字。写真のように文字を取り出せないファイルでは undefined で、2回の読みだけで決める
export type ImageReading = TwoReadings & { lines: readonly SourceLine[] | undefined };

// 同じ名前で値の違う品の片方だけが残ると、残った値がもう片方の値として使われるので、hasEmptyReading の枚の品のほかは、どちらも残さない
export const findImageRows = (
  readings: readonly ImageReading[],
): { rows: MenuRow[]; rejectedRows: RememberedRow[] } => {
  const checked = readings.map((reading) =>
    checkReading(
      { ...tidyReading(reading), lines: reading.lines },
      readings.flatMap(({ lines }) => (lines === reading.lines ? [] : (lines ?? []))),
    ),
  );
  const read = checked.flatMap(({ rows }) => rows.map((row) => ({ row, label: toLabel(row) })));
  const readByValues = Map.groupBy(read, ({ row }) => toNutrientsKey(row));
  const isRead = (row: ImageRow): boolean =>
    readByValues
      .get(toNutrientsKey(row))
      ?.some(({ label }) => canBeSameItem(toLabel(row), label)) === true;
  // 大きさや持ち帰りの印まで同じでなければ、黙って落とすと、残った品の値が代わりに使われる
  const isSameItemRead = (row: ImageRow): boolean =>
    read.some(
      (one) =>
        toRowLabelKey(one.row) === toRowLabelKey(row) &&
        one.row.isTakeoutOnly === row.isTakeoutOnly,
    );
  const rejected = checked.flatMap(({ written, isOnOtherPages, hasEmptyReading }) =>
    written.filter(
      ({ row }) =>
        !isRead(row) &&
        // 頼んだ枚の外の品まで書くことがある。その品は、その枚を頼んだ読みで決める
        !isOnOtherPages(row) &&
        !(hasEmptyReading && isSameItemRead(row)),
    ),
  );
  const rejectedLabels = [
    ...new Map(rejected.map(({ row, reason }) => [toRowLabelKey(row), { row, reason }])).values(),
  ].map(({ row, reason }) => ({ label: toLabel(row), reason }));
  const judged = read.map(({ row, label }) => ({
    row,
    reason: rejectedLabels.find((one) => canBeSameItem(one.label, label))?.reason,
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

const toLabel = ({ name, size }: MenuRow): Label => {
  const [maskedName, maskedSize] = [maskBrokenLetters(name), maskBrokenLetters(size ?? "")];
  return {
    name: toItemKey(maskedName),
    hasSize: size !== null,
    whole: toRowLabelKey({ name: maskedName, size: maskedSize }),
  };
};

// 大きさを書かずに落ちた行は、どの大きさの値だったか分からない
const canBeSameItem = (one: Label, other: Label): boolean =>
  one.whole === other.whole ||
  ([one, other].every(({ name }) => isMostlyReadable(name)) &&
    (isSameExceptBrokenLetters(one.whole, other.whole) ||
      (!(one.hasSize && other.hasSize) && isSameExceptBrokenLetters(one.name, other.name))));

const toMenuRow = ({ isTakeoutOnly, ...row }: ImageRow): MenuRow =>
  isTakeoutOnly ? { ...row, section: takeoutSection.compose(row.section) } : row;

type CheckedReading = {
  rows: ImageRow[];
  // reason は、残さなかったときの理由
  written: { row: ImageRow; reason: RememberedRow["reason"] }[];
  isOnOtherPages: (row: ImageRow) => boolean;
  // 一部の店舗だけの表は書かせないが、片方の読みだけが書くことがある。その値で、ほかの枚で読めた同じ名前の品を落とさない
  hasEmptyReading: boolean;
};

// 別の枚に、同じ名前で値の違う品（店内用と持ち帰り用など）が載っていることがあるので、読ませた枚の中だけで照らす
const checkReading = (
  { first, second, lines }: ImageReading,
  otherLines: readonly SourceLine[],
): CheckedReading => {
  const allRows = [...first, ...second];
  const readTwice = keepRowsReadTwice(first, second).filter(({ name }) => isReadable(name));
  const labelsReadTwice = new Set(readTwice.map(toRowLabelKey));
  return {
    rows: lines === undefined ? readTwice : readTwice.filter(createLineCheck(lines, allRows)),
    written: allRows.map((row) => ({
      row,
      reason: labelsReadTwice.has(toRowLabelKey(row))
        ? "numbers_not_on_line"
        : "conflicting_values",
    })),
    isOnOtherPages: createLineCheck(otherLines, allRows),
    hasEmptyReading: first.length === 0 || second.length === 0,
  };
};
