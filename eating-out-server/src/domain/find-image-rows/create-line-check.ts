import { isNumberCell, readNumbers } from "../check-menu-rows";
import type { MenuRow } from "../menu-row";
import { toItemKey } from "../to-item-key";
import type { SourceLine } from "../to-source-lines";

// 字の壊れた品名は照らし切れないので、値の前の文字が、ほかの品の名前や、ほかの値の前の文字より近いときだけ、その品の値とみる。
// 大きさが表の見出しにだけあって行からは分からないときは、同じ品の大きさどうしは比べ切れない
export const createLineCheck = (
  lines: readonly SourceLine[],
  written: readonly MenuRow[],
): ((row: MenuRow) => boolean) => {
  const labels = [
    ...new Map(
      written.map(({ name, size }): [string, Label] => {
        const label = `${name}${size ?? ""}`;
        return [label, { nameKey: toItemKey(name), pairs: listPairs(label) }];
      }),
    ).values(),
  ];
  const amounts = lines.flatMap(listAmounts);
  return (row) => {
    const nameKey = toItemKey(row.name);
    const name = listPairs(row.name);
    const label = listPairs(`${row.name}${row.size ?? ""}`);
    return keepNearest(label, keepNearest(name, amounts)).some(({ numbers, beside }) => {
      const own = measureLikeness(label, beside);
      return (
        hasAmountsOf(row, numbers) &&
        own >= minimumLikeness &&
        labels.every((other) => {
          const likeness = measureLikeness(other.pairs, beside);
          return other.nameKey === nameKey ? likeness <= own : likeness < own;
        })
      );
    });
  };
};

type Label = { nameKey: string; pairs: ReadonlySet<string> };

const minimumLikeness = 0.3;

const keepNearest = (text: ReadonlySet<string>, amounts: readonly Amounts[]): Amounts[] => {
  const likenesses = amounts.map(({ beside }) => measureLikeness(text, beside));
  const highest = Math.max(...likenesses);
  return amounts.filter((_, index) => likenesses[index] === highest);
};

// 続けて並ぶ値と、そのすぐ前の文字
type Amounts = { numbers: readonly (number | undefined)[]; beside: ReadonlySet<string> };

const listAmounts = ({ cells }: SourceLine): Amounts[] => {
  const numbers = cells.map((cell) => (isNumberCell(cell) ? readNumbers(cell.text)[0] : undefined));
  return numbers.flatMap((number, start) => {
    if (number === undefined) return [];
    const previous = numbers.slice(0, start).findLastIndex((amount) => amount !== undefined);
    const texts = cells.slice(previous + 1, start).map(({ text }) => text);
    return texts.length === 0
      ? []
      : [{ numbers: numbers.slice(start), beside: listPairs(texts.join("")) }];
  });
};

const hasAmountsOf = (
  { kcal, protein, fat, carbohydrate, salt }: MenuRow,
  numbers: Amounts["numbers"],
): boolean =>
  [kcal, protein, fat, carbohydrate, salt]
    .filter((amount) => amount !== null)
    .every((amount, index) => numbers[index] === amount);

const measureLikeness = (some: ReadonlySet<string>, others: ReadonlySet<string>): number =>
  (2 * [...some].filter((pair) => others.has(pair)).length) / (some.size + others.size);

const listPairs = (text: string): ReadonlySet<string> => {
  const characters = Array.from(toItemKey(text));
  return new Set(
    ["", ...characters].map((character, index) => character + (characters[index] ?? "")),
  );
};
