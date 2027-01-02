export const sharesWords = (item: string, menuItemName: string): boolean => {
  const comparableItem = toComparable(item);
  const comparableName = toComparable(menuItemName);
  return Array.from({ length: Math.max(comparableItem.length - 1, 1) }, (_, start) =>
    comparableItem.slice(start, start + 2),
  ).some((pair) => comparableName.includes(pair));
};

const toComparable = (name: string): string =>
  name.normalize("NFKC").toLowerCase().replaceAll(/\s/gu, "");
