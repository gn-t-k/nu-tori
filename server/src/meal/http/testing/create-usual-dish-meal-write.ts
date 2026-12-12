import { generateRecordId } from "../../../domain/record-id";

type UsualDishMealWrite = {
  id: string;
  type: "create_usual_dish_meal";
  meal: Record<string, unknown>;
  dishes: {
    dishId: string;
    sourceDishId: string;
    ingredients: { ingredientId: string; sourceIngredientId: string }[];
  }[];
};

// 写しの ID は端末が振るので、元の ID の並びから写しの ID を振って書き込みを作る
export const createUsualDishMealWrite = (
  sources: readonly { dishId: string; ingredientIds: readonly string[] }[],
  overrides: { id?: string; meal?: Record<string, unknown> } = {},
): UsualDishMealWrite => {
  const sentAt = Date.now();
  return {
    id: overrides.id ?? generateRecordId(),
    type: "create_usual_dish_meal",
    meal: {
      id: generateRecordId(),
      eatenAt: sentAt,
      eatenAtUtcOffsetSeconds: 32_400,
      sentAt,
      sentTimeZone: "Asia/Tokyo",
      ...overrides.meal,
    },
    dishes: sources.map(({ dishId, ingredientIds }) => ({
      dishId: generateRecordId(),
      sourceDishId: dishId,
      ingredients: ingredientIds.map((sourceIngredientId) => ({
        ingredientId: generateRecordId(),
        sourceIngredientId,
      })),
    })),
  };
};
