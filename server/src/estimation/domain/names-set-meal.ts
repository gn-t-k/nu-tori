export const namesSetMeal = (item: string): boolean =>
  /定食|セット|膳|ランチ|弁|プレート/u.test(item.normalize("NFKC"));
