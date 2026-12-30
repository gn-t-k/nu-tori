import { compareEnergy, isRowOfReadableText } from "../check-menu-rows";
import type { MenuRow } from "../menu-row";
import { takeoutSection } from "../takeout-section";
import { toItemKey } from "../to-item-key";
import { toRowLabelKey } from "../to-row-label-key";

// 画像には照らす文字が無いので、2回読んで同じ値だった行だけを残す
export const keepRowsReadTwice = (
  first: readonly MenuRow[],
  second: readonly MenuRow[],
): MenuRow[] => {
  const isSameItem = createItemMatcher(first, second);
  return first.flatMap((row) => {
    if (!isRowOfReadableText(row) || compareEnergy(row)?.isMisread === true) return [];
    const same = second.filter(
      (other) => isSameItem(row, other) && toValuesKey(row) === toValuesKey(other),
    );
    if (same.length === 0) return [];
    return [{ ...row, section: findSharedSection(row, same) }];
  });
};

// 片方の読みでも持ち帰りの表の品なら、店内の品と取り違えないように、持ち帰りの区分にする
const findSharedSection = (row: MenuRow, same: readonly MenuRow[]): string | null => {
  const sections = [row, ...same].map(({ section }) => section ?? "");
  const [first = "", ...others] = sections.map(
    (section) => takeoutSection.parse(section) ?? section,
  );
  const shared = findShorterSection(first, others);
  return sections.some((section) => takeoutSection.parse(section) !== undefined)
    ? takeoutSection.compose(shared ?? "").trim()
    : shared;
};

// 見出しをどこまで区分に書くかは読むたびに違うので、片方がもう片方を含めば、短いほうを取る
const findShorterSection = (section: string, others: readonly string[]): string | null => {
  const key = toItemKey(section);
  if (key === "") return null;
  return others.some((other) => toItemKey(other).includes(key))
    ? section
    : (others.find((other) => toItemKey(other) !== "" && key.includes(toItemKey(other))) ?? null);
};

// 品名の細かな書き方は読むたびに違うが、頭の同じ品がほかにあれば、どちらの品の値かを決められない
const createItemMatcher = (first: readonly MenuRow[], second: readonly MenuRow[]) => {
  const readings = [first, second].map((rows) =>
    Map.groupBy(new Set(rows.map(({ name }) => toItemKey(name))), toHead),
  );
  return (row: MenuRow, other: MenuRow): boolean => {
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

const toValuesKey = ({ kcal, protein, fat, carbohydrate, salt }: MenuRow): string =>
  JSON.stringify([kcal, protein, fat, carbohydrate, salt]);

const toKey = (text: string | null): string | null => (text === null ? null : toItemKey(text));
