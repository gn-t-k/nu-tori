import type { RecordId } from "../../../domain/record-id";
import type { DishEstimationStatus } from "../../../dish-estimation-status/domain/dish-estimation-status";
import { isAwaitingMealEstimation } from "../../../meal-estimation-status/domain/meal-awaits-estimation";
import type { MealEstimationStatus } from "../../../meal-estimation-status/domain/meal-estimation-status";

export type UsualDishSource = {
  dishId: RecordId;
  name: string;
  currentIngredientCount: number;
  estimationStatus: DishEstimationStatus | undefined;
  meal: { eatenAt: Date; sentAt: Date; estimationStatus: MealEstimationStatus };
};

export const usualDishesRangeMs = 28 * 24 * 60 * 60 * 1000;
const maximumCount = 100;

// 読むときに今の時刻を持たないので、いちばん新しい食事の時刻から 28 × 24 時間を範囲にする（#1254 の「いつもの料理の決め方」）
export const selectUsualDishes = (input: {
  latestMealEatenAt: Date;
  dishes: readonly UsualDishSource[];
}): RecordId[] => {
  const from = input.latestMealEatenAt.getTime() - usualDishesRangeMs;
  const byName = new Map<string, { count: number; newest: UsualDishSource }>();
  for (const dish of input.dishes) {
    if (dish.meal.eatenAt.getTime() < from || !isCopyable(dish)) {
      continue;
    }
    const name = dish.name.trim();
    const group = byName.get(name);
    byName.set(name, {
      count: (group?.count ?? 0) + 1,
      newest:
        group === undefined || compareNewestFirst(dish, group.newest) < 0 ? dish : group.newest,
    });
  }
  return [...byName.values()]
    .toSorted((a, b) => b.count - a.count || compareNewestFirst(a.newest, b.newest))
    .slice(0, maximumCount)
    .map(({ newest }) => newest.dishId);
};

// 中身の決まった料理だけを写す。推定し直しをしていない料理は、料理ごとの推定の状態を持たない。
// 料理なし・推定できなかった食事にも、あとから足して推定できた料理はある
const isCopyable = (dish: UsualDishSource): boolean =>
  !isAwaitingMealEstimation(dish.meal.estimationStatus) &&
  (dish.estimationStatus === undefined || dish.estimationStatus === "estimated") &&
  dish.currentIngredientCount > 0;

const compareNewestFirst = (a: UsualDishSource, b: UsualDishSource): number =>
  b.meal.eatenAt.getTime() - a.meal.eatenAt.getTime() ||
  b.meal.sentAt.getTime() - a.meal.sentAt.getTime();
