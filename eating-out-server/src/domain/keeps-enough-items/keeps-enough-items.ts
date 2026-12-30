import { commonSizePattern } from "../common-size-pattern";
import type { MenuItem } from "../menu";
import { toItemKey } from "../to-item-key";
import { toItemKeyWithoutBrackets } from "../to-item-key-without-brackets";

export const keepsEnoughItems = ({
  current,
  next,
}: Record<"current" | "next", readonly MenuItem[]>): boolean => {
  const currentNames = listNames(current);
  const nextNames = listNames(next);
  const keptNames = [...currentNames].filter((name) => nextNames.has(name));
  return (
    nextNames.size >= currentNames.size * minimumCountShare &&
    keptNames.length >= currentNames.size * minimumNameShare
  );
};

const listNames = (items: readonly MenuItem[]): Set<string> =>
  new Set(items.map(({ name }) => toNameWithoutSize(name)));

// 大きさは、同じ表でも読むたびに、品名に入ったり大きさの欄に入ったりする
const toNameWithoutSize = (name: string): string =>
  toItemKeyWithoutBrackets(name).replace(sizesAtEnd, "") || toItemKey(name);

const sizesAtEnd = new RegExp(String.raw`(?:${commonSizePattern}|[温冷]|\d+(?:g|ml))+$`, "u");

const minimumCountShare = 0.8;
const minimumNameShare = 0.5;
