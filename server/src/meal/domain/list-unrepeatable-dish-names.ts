import type { MealContents } from "./meal-contents";

export const listUnrepeatableDishNames = ({ estimation, dishes }: MealContents): string[] =>
  dishes
    .filter(
      ({ ingredients, hasFailedEstimation }) =>
        estimation !== "settled" || ingredients.length === 0 || hasFailedEstimation,
    )
    .map(({ dish }) => dish.name);
