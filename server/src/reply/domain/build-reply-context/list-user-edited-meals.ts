import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
import type { MealUserEdit } from "../../../meal/domain/meal-user-edit";
import type { RecentMeal } from "../../../meal/domain/select-recent-meals";
import type { ReplyContextEditedItem, ReplyContextUserEditedMeal } from "../reply-context";

export const listUserEditedMeals = (
  recentMeals: readonly RecentMeal[],
  userEdits: readonly MealUserEdit[],
  toWallClock: (instant: Date) => string,
): ReplyContextUserEditedMeal[] =>
  recentMeals.flatMap(({ day, contents: { meal, dishes } }) => {
    const editedItems = [
      { recordId: meal.id, item: { type: "eaten_at" } as const },
      ...dishes.flatMap(({ dish, ingredients }) => [
        { recordId: dish.id, item: toEditedDish(dish) },
        ...ingredients.map(({ id, name, quantity, unit }) => ({
          recordId: id,
          item: {
            type: "ingredient",
            dishName: dish.name,
            name,
            quantity: { value: quantity, unit },
          } as const,
        })),
      ]),
    ].flatMap(({ recordId, item }) => {
      const editTimes = userEdits
        .filter((edit) => edit.recordId === recordId)
        .map(({ editedAt }) => editedAt.getTime());
      return editTimes.length === 0 ? [] : [{ item, lastEditedAt: Math.max(...editTimes) }];
    });
    return editedItems.length === 0
      ? []
      : [
          {
            mealId: meal.id,
            day,
            eatenAt: formatEatenAt(meal),
            lastEditedAt: toWallClock(
              new Date(Math.max(...editedItems.map(({ lastEditedAt }) => lastEditedAt))),
            ),
            editedItems: editedItems.map(({ item }) => item),
          },
        ];
  });

const toEditedDish = ({
  name,
  quantity,
}: RecentMeal["contents"]["dishes"][number]["dish"]): ReplyContextEditedItem => ({
  type: "dish",
  name,
  quantity: quantity === undefined ? undefined : { value: quantity.value, unit: quantity.unit },
});
