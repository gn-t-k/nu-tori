export const countLeading = <Item>(
  items: readonly Item[],
  isCounted: (item: Item) => boolean,
): number => {
  const firstOther = items.findIndex((item) => !isCounted(item));
  return firstOther === -1 ? items.length : firstOther;
};
