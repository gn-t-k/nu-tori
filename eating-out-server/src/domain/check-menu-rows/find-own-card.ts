import type { MenuRow } from "../menu-row";
import type { SourceCell } from "../source-page";
import { trimMarks } from "../trim-marks";
import { isOnlyNutrientName } from "./heading-words";
import { isNumberCell } from "./index-lines";
import { toLabel } from "./to-label";

export type OwnCard = { card: SourceCell; besideCells: SourceCell[] };

// 「見本丼 860円 613kcal」のように、1つの欄に品名と熱量を書いたもの。2つあれば、どちらがその品の欄かを決めない
export const findOwnCard = (
  { name, size }: MenuRow,
  { cells, itemNames }: { cells: readonly SourceCell[]; itemNames: ReadonlySet<string> },
): OwnCard | undefined => {
  if (size !== null) return undefined;
  const cards = cells.filter(
    (cell) => !isNumberCell(cell) && kcalAmount.test(cell.text.normalize("NFKC")),
  );
  const [card, ...sameNames] = cards.filter(
    ({ text }) => startsWithName(text, name) && !startsWithLongerName(text, { name, itemNames }),
  );
  if (card === undefined || sameNames.length > 0) return undefined;
  return {
    card: { ...card, text: cutBeforeSecondEnergy(card.text) },
    besideCells: cells.filter((cell) => !cards.includes(cell) || isNutrition(cell)),
  };
};

const isNutrition = ({ text }: SourceCell): boolean =>
  isOnlyNutrientName(toLabel(/^\D*/u.exec(text)?.[0] ?? ""));

const kcalAmount = /\d\s*kcal/iu;

const toCardLabel = (text: string): string => toLabel(trimMarks(text));

const toComparable = (text: string): string => trimMarks(text.normalize("NFKC").toLowerCase());

const startsWithName = (text: string, name: string): boolean => {
  const rest = Array.from(toComparable(name).replaceAll(/\s/gu, "")).reduce<string | undefined>(
    (left, character) => {
      const next = left?.trimStart();
      return next?.startsWith(character) === true ? next.slice(character.length) : undefined;
    },
    toComparable(text),
  );
  return rest !== undefined && /^(?:$|[\s\d([【])/u.test(rest);
};

const startsWithLongerName = (
  text: string,
  { name, itemNames }: { name: string; itemNames: ReadonlySet<string> },
): boolean => {
  const own = toCardLabel(name);
  const label = toCardLabel(text);
  return [...itemNames]
    .map(trimMarks)
    .some((other) => other !== own && other.startsWith(own) && label.startsWith(other));
};

// 「スープを半分残した場合、545kcal」のような、条件の違う値を除く
const cutBeforeSecondEnergy = (text: string): string => {
  const [, second] = text.normalize("NFKC").matchAll(/[\d,.]+\s*kcal/giu);
  return second === undefined ? text : text.normalize("NFKC").slice(0, second.index);
};
