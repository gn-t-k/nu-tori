import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import type { Ingredient } from "../../../ingredient/domain/ingredient";
import type { RecentMeal } from "../../../meal/domain/select-recent-meals";
import type { Meal } from "../../../meal/domain/meal";
import type { MealContents } from "../../../meal/domain/meal-contents";
import type { CorrectableMeal, MealRemoval } from "../correctable-meal";
import { asksToRemoveMeal } from "./asks-to-remove-meal";

export const listCorrectableMeals = (
  recentMeals: readonly RecentMeal[],
  previousAiUtterance: Pick<AiUtterance, "body" | "mealIds"> | undefined,
): CorrectableMeal[] => {
  let lastNumber = 0;
  const nextNumber = (): number => {
    lastNumber += 1;
    return lastNumber;
  };
  return recentMeals
    .filter(({ contents }) => contents.estimation === "settled")
    .map(({ day, contents: { meal, dishes } }) => ({
      mealId: meal.id,
      day,
      eatenAt: formatEatenAt(meal),
      removal: dishes.every(isCorrectable)
        ? judgeRemoval(meal, previousAiUtterance)
        : "on_meal_screen",
      dishes: dishes
        .filter(isCorrectable)
        .map(({ dish: { id: dishId, name, quantity }, ingredients }) => ({
          number: nextNumber(),
          dishId,
          name,
          quantity: {
            value: quantity.value,
            unit: quantity.unit,
            gramsPerUnit: sumRecordedGrams(ingredients) / quantity.value,
          },
          isShopPublished: ingredients.some(isShopPublished),
          ingredients: ingredients.map((ingredient) => ({
            number: nextNumber(),
            ingredientId: ingredient.id,
            name: ingredient.name,
            quantity: {
              value: ingredient.quantity,
              unit: ingredient.unit,
              gramsPerUnit: isShopPublished(ingredient) ? 0 : ingredient.edibleGramsPerUnit,
            },
          })),
        })),
      dishVersions: dishes.map(({ dish }) => ({ dishId: dish.id, version: dish.version })),
    }))
    .filter(({ dishes }) => dishes.length > 0);
};

type DishContents = MealContents["dishes"][number];

type CorrectableDishContents = DishContents & {
  dish: { quantity: NonNullable<DishContents["dish"]["quantity"]> };
};

// 元に戻した料理は推定の状態を持たない。端末は、量の無い料理を推定の前と読む
const isCorrectable = (contents: DishContents): contents is CorrectableDishContents =>
  !contents.hasFailedEstimation && contents.dish.quantity !== undefined;

// 写しただけの食事は、消しても元の食事からもう一度記録できる（#1553）
const judgeRemoval = (
  { id, entryMethod }: Pick<Meal, "id" | "entryMethod">,
  previousAiUtterance: Pick<AiUtterance, "body" | "mealIds"> | undefined,
): MealRemoval =>
  entryMethod === "usual_dish"
    ? "immediate"
    : previousAiUtterance !== undefined && asksToRemoveMeal(previousAiUtterance, id)
      ? "confirmed"
      : "after_confirmation";

const isShopPublished = ({ nutrientSource }: Pick<Ingredient, "nutrientSource">): boolean =>
  nutrientSource.type === "shop_published";

const sumRecordedGrams = (
  ingredients: readonly Pick<Ingredient, "quantity" | "edibleGramsPerUnit" | "nutrientSource">[],
): number =>
  ingredients.some(isShopPublished)
    ? 0
    : ingredients.reduce(
        (sum, { quantity, edibleGramsPerUnit }) => sum + quantity * edibleGramsPerUnit,
        0,
      );
