export const namesSetMeal = (item: string): boolean =>
  /定食|セット|膳|御前|弁当|プレート|モーニング|コンボ|(?<!ク)ランチ|(?<!オート)ミール/u.test(
    item.normalize("NFKC"),
  );
