import { compareEnergy, isRowOfReadableText } from "../check-menu-rows";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";

// 画像には照らす文字が無いので、2回読んで同じ値だった行だけを残す
export const keepRowsReadTwice = (
  first: readonly MenuRow[],
  second: readonly MenuRow[],
): MenuRow[] => {
  const isSameItem = createItemMatcher(first, second);
  return first.flatMap((row) => {
    if (!isRowOfReadableText(row) || compareEnergy(row)?.isMisread === true) return [];
    const same = second.filter(
      (other) => isSameItem(row.name, other.name) && toValuesKey(row) === toValuesKey(other),
    );
    if (same.length === 0) return [];
    return [{ ...row, section: findSharedSection(row, same) }];
  });
};

// 見出しをどこまで区分に書くかは読むたびに違うので、片方がもう片方を含めば、短いほうを取る
const findSharedSection = ({ section }: MenuRow, same: readonly MenuRow[]): string | null => {
  if (section === null) return null;
  const key = toItemKey(section);
  const others = same.flatMap((other) => other.section ?? []);
  return others.some((other) => toItemKey(other).includes(key))
    ? section
    : (others.find((other) => toItemKey(other) !== "" && key.includes(toItemKey(other))) ?? null);
};

// 品名の細かな書き方は読むたびに違うが、頭の同じ品がほかにあれば、どちらの品の値かを決められない
const createItemMatcher = (first: readonly MenuRow[], second: readonly MenuRow[]) => {
  const readings = [first, second].map((rows) =>
    Map.groupBy(new Set(rows.map(({ name }) => toItemKey(name))), toHead),
  );
  return (name: string, other: string): boolean => {
    const [key, otherKey] = [toItemKey(name), toItemKey(other)];
    return (
      key === otherKey ||
      (toHead(key) === toHead(otherKey) &&
        readings.every((itemsByHead) => itemsByHead.get(toHead(key))?.length === 1))
    );
  };
};

const toHead = (itemKey: string): string => itemKey.slice(0, comparedCharacters);
const comparedCharacters = 6;

const toValuesKey = ({ size, kcal, protein, fat, carbohydrate, salt }: MenuRow): string =>
  JSON.stringify([toKey(size), kcal, protein, fat, carbohydrate, salt]);

const toKey = (text: string | null): string | null => (text === null ? null : toItemKey(text));
