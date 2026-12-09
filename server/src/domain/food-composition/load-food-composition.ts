import { createFoodCompositionSearch } from "./create-food-composition-search";
import { loadFoodCompositionTable } from "./load-food-composition-table";

let foodComposition: ReturnType<typeof createFoodCompositionSearch> | undefined;

// 読み込みと索引づくりに 100 ms ほどかかるので、最初に呼ばれたときに1度だけ行い、Worker の起動では払わない
export const loadFoodComposition = () => {
  foodComposition ??= createFoodCompositionSearch(loadFoodCompositionTable());
  return foodComposition;
};
