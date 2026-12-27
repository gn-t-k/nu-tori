import type { RecordId } from "../../../domain/record-id";
import type { ScheduledEstimationStatus } from "../../../estimation/domain/scheduled-estimation-status";
import {
  isAwaitingMealEstimation,
  type MealEstimationStatus,
} from "../../../meal-estimation-status/domain/meal-estimation-status";

export type UsualDishSource = {
  dishId: RecordId;
  name: string;
  currentIngredientCount: number;
  estimationStatus: ScheduledEstimationStatus | undefined;
  meal: { eatenAt: Date; sentAt: Date; estimationStatus: MealEstimationStatus };
};

export const selectUsualDishes = (dishes: readonly UsualDishSource[]): RecordId[] => {
  const maximumCount = 100;
  const byName = new Map<string, { count: number; newest: UsualDishSource }>();
  for (const dish of dishes) {
    if (!hasSettledContents(dish)) {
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

const hasSettledContents = (dish: UsualDishSource): boolean =>
  !isAwaitingMealEstimation(dish.meal.estimationStatus) &&
  (dish.estimationStatus === undefined || dish.estimationStatus === "estimated") &&
  dish.currentIngredientCount > 0;

const compareNewestFirst = (a: UsualDishSource, b: UsualDishSource): number =>
  b.meal.eatenAt.getTime() - a.meal.eatenAt.getTime() ||
  b.meal.sentAt.getTime() - a.meal.sentAt.getTime();
