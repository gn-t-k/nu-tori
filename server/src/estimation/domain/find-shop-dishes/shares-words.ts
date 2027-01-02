import { toItemKey } from "./to-item-key";

export const sharesWords = (item: string, menuItemName: string): boolean => {
  const itemKey = toItemKey(item);
  const menuItemKey = toItemKey(menuItemName);
  return Array.from({ length: Math.max(itemKey.length - 1, 1) }, (_, start) =>
    itemKey.slice(start, start + 2),
  ).some((pair) => menuItemKey.includes(pair));
};
