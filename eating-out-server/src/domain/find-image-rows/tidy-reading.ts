import { commonSizePattern } from "../common-size-pattern";
import type { ImageRow } from "../image-row";
import { toItemKey } from "../to-item-key";
import { toNutrientsKey } from "../to-nutrients-key";
import {
  isReadable,
  isSameExceptBrokenLetters,
  maskBrokenLetters,
} from "./is-same-except-broken-letters";

export type TwoReadings = { first: readonly ImageRow[]; second: readonly ImageRow[] };

export const tidyReading = ({ first, second }: TwoReadings): TwoReadings => {
  const [tidyFirst, tidySecond] = [
    first.map(moveSizeOutOfSection),
    second.map(moveSizeOutOfSection),
  ];
  return {
    first: tidyFirst.map((row) => repairName(row, tidySecond)),
    second: tidySecond.map((row) => repairName(row, tidyFirst)),
  };
};

// 大きさごとに品をまとめた表では、大きさが区分に書かれることがある
const moveSizeOutOfSection = (row: ImageRow): ImageRow => {
  const { section, size } = row;
  if (section === null) return row;
  if (!isReadable(section)) return { ...row, section: null };
  return size === null && wholeSize.test(toItemKey(section))
    ? { ...row, section: null, size: section }
    : row;
};

const wholeSize = new RegExp(`^${commonSizePattern}$`, "u");

// AI は PDF の見た目と中の文字の両方を見るので、壊れた字のまま品名を書くことがある。
// 名前だけで直すと別の品の値になりうるので、もう1回の読みに、同じ大きさと値の品があるときだけ直す
const repairName = (row: ImageRow, others: readonly ImageRow[]): ImageRow => {
  if (isReadable(row.name)) return row;
  const names = new Map(
    others
      .filter(
        (other) =>
          isReadable(other.name) &&
          isSameExceptBrokenLetters(toMaskedKey(row.name), toMaskedKey(other.name)) &&
          toItemKey(row.size ?? "") === toItemKey(other.size ?? "") &&
          toNutrientsKey(row) === toNutrientsKey(other),
      )
      .map(({ name }) => [toItemKey(name), name]),
  );
  const [name] = names.values();
  return names.size === 1 && name !== undefined ? { ...row, name } : row;
};

const toMaskedKey = (name: string): string => toItemKey(maskBrokenLetters(name));
