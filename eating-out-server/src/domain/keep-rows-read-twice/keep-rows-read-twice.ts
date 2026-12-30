import { compareEnergy, isRowOfReadableText } from "../check-menu-rows";
import type { ImageRow } from "../image-row";
import { toItemKey } from "../to-item-key";
import { toNutrientsKey } from "../to-nutrients-key";
import { toRowLabelKey } from "../to-row-label-key";

// 画像には照らす文字が無いので、2回読んで同じ値だった行だけを残す
export const keepRowsReadTwice = (
  first: readonly ImageRow[],
  second: readonly ImageRow[],
): ImageRow[] => {
  const isSameItem = createItemMatcher(first, second);
  return first.flatMap((row) => {
    if (!isRowOfReadableText(row) || compareEnergy(row)?.isMisread === true) return [];
    const same = second.filter(
      (other) => isSameItem(row, other) && toNutrientsKey(row) === toNutrientsKey(other),
    );
    if (same.length === 0) return [];
    const sameKind = same.filter(({ isTakeoutOnly }) => isTakeoutOnly === row.isTakeoutOnly);
    return [
      {
        ...row,
        section: findSharedSection(row, sameKind.length === 0 ? same : sameKind),
        // 片方の読みだけが持ち帰りの品としていれば、店内の品と取り違えないほうに倒す
        isTakeoutOnly: row.isTakeoutOnly || sameKind.length === 0,
      },
    ];
  });
};

// 見出しをどこまで区分に書くかは読むたびに違うので、片方がもう片方を含めば、短いほうを取る
const findSharedSection = ({ section }: ImageRow, same: readonly ImageRow[]): string | null => {
  if (section === null) return null;
  const key = toItemKey(section);
  const others = same.flatMap((other) => other.section ?? []);
  return others.some((other) => toItemKey(other).includes(key))
    ? section
    : (others.find((other) => toItemKey(other) !== "" && key.includes(toItemKey(other))) ?? null);
};

// 品名の細かな書き方は読むたびに違うが、頭の同じ品がほかにあれば、どちらの品の値かを決められない
const createItemMatcher = (first: readonly ImageRow[], second: readonly ImageRow[]) => {
  const readings = [first, second].map((rows) =>
    Map.groupBy(new Set(rows.map(({ name }) => toItemKey(name))), toHead),
  );
  return (row: ImageRow, other: ImageRow): boolean => {
    const [key, otherKey] = [toItemKey(row.name), toItemKey(other.name)];
    return (
      toRowLabelKey(row) === toRowLabelKey(other) ||
      (toKey(row.size) === toKey(other.size) &&
        toHead(key) === toHead(otherKey) &&
        readings.every((itemsByHead) => itemsByHead.get(toHead(key))?.length === 1))
    );
  };
};

const toHead = (itemKey: string): string => itemKey.slice(0, comparedCharacters);
const comparedCharacters = 6;

const toKey = (text: string | null): string | null => (text === null ? null : toItemKey(text));
