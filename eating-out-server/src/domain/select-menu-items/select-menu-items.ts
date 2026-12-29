import type { Menu, MenuItem } from "../menu";
import { toItemKey } from "../to-item-key";

export type MenuSelection =
  | { result: "selected"; items: MenuItem[]; omittedItems: number }
  | { result: "value_rejected" }
  | { result: "not_on_menu" };

export const selectMenuItems = (menu: Menu, words = ""): MenuSelection => {
  const key = toItemKey(words);
  if (key === "" && words !== "") return { result: "not_on_menu" };
  const includesWords = ({ name }: { name: string }): boolean => toItemKey(name).includes(key);
  const hits = menu.items.filter(includesWords);
  if (hits.length === 0) {
    return { result: menu.rejectedSizes.some(includesWords) ? "value_rejected" : "not_on_menu" };
  }
  const items = takeWithinLimit(hits);
  return { result: "selected", items, omittedItems: hits.length - items.length };
};

export const maximumListedSizeCount = 2000;

const takeWithinLimit = (items: readonly MenuItem[]): MenuItem[] => {
  let sizeCount = 0;
  const firstOverflowing = items.findIndex(({ sizes }) => {
    sizeCount += sizes.length;
    return sizeCount > maximumListedSizeCount;
  });
  return items.slice(0, firstOverflowing === -1 ? items.length : firstOverflowing);
};
