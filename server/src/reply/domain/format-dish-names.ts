export const formatDishNames = (dishNames: readonly string[]): string =>
  dishNames.length === 0 ? "料理なし" : dishNames.join("、");
