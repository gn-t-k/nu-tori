import { R } from "@praha/byethrow";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import type { RecordId } from "../../domain/record-id";
import type { MealWrite, PluginDishContents } from "../../meal/domain/meal-write";
import { deriveRecordId } from "./derive-record-id";
import { type ParsedReadDish, parseReadDishes } from "./parse-read-dishes";
import type { ReadMealRequest } from "./read-meal-request";
import { type ReadMealProblem, ReadMealUnacceptableError } from "./read-meal-unacceptable-error";
import { resolveRecordedAt } from "./resolve-recorded-at";

export const composeReadMealWrite = (
  request: ReadMealRequest,
  { now, timeZone }: { now: Date; timeZone: string },
): R.ResultAsync<Extract<MealWrite, { type: "create_read_meal" }>, ReadMealUnacceptableError> =>
  R.pipe(
    R.collect({
      eatenAt: R.pipe(
        resolveRecordedAt(request.eatenAt, { now, timeZone }),
        R.mapError((problem): ReadMealProblem => ({ type: "eaten_at_unacceptable", problem })),
      ),
      dishes: parseReadDishes(request.dishes),
    }),
    R.mapError((problems) => new ReadMealUnacceptableError({ problems: problems.flat() })),
    R.andThen(async ({ eatenAt, dishes }) => {
      const mealId = await deriveRecordId(
        "read_meal",
        request.clientId,
        request.requestId,
        eatenAt.idSeed,
        dishes.map(toSeed),
      );
      return R.succeed({
        id: await deriveRecordId("create_read_meal", mealId),
        type: "create_read_meal" as const,
        meal: {
          id: mealId,
          eatenAt: eatenAt.instant,
          eatenAtUtcOffsetSeconds: computeUtcOffsetSeconds(eatenAt.instant, timeZone),
          sentAt: now,
          sentTimeZone: timeZone,
        },
        dishes: await Promise.all(
          dishes.map((dish, positionInMeal) => identifyDish(dish, { mealId, positionInMeal })),
        ),
      });
    }),
  );

// 成分表の値は、表を直すと変わるので種に入れない
const toSeed = ({ name, quantity, unit, ingredients }: ParsedReadDish) => [
  name,
  quantity,
  unit,
  ingredients.map((ingredient) => [
    ingredient.name,
    ingredient.grams,
    ingredient.nutrientSource.type,
    ...(ingredient.nutrientSource.type === "food_composition"
      ? [ingredient.nutrientSource.foodNumber]
      : [
          ingredient.nutrientSource.type === "nutrition_label"
            ? ingredient.nutrientSource.labelBasisGrams
            : null,
          Object.entries(ingredient.nutrients).toSorted(([a], [b]) => (a < b ? -1 : 1)),
        ]),
  ]),
];

const identifyDish = async (
  { name, quantity, unit, ingredients }: ParsedReadDish,
  placement: { mealId: RecordId; positionInMeal: number },
): Promise<PluginDishContents> => {
  const dishId = await deriveRecordId("dish", placement.mealId, placement.positionInMeal);
  return {
    dish: {
      id: dishId,
      ...placement,
      name,
      quantity: { value: quantity, unit, source: "estimated" },
    },
    ingredients: await Promise.all(
      ingredients.map(async ({ grams, ...ingredient }, positionInDish) => ({
        ...ingredient,
        id: await deriveRecordId("ingredient", dishId, positionInDish),
        dishId,
        quantity: grams,
        quantitySource: "estimated",
        unit: "g",
        edibleGramsPerUnit: 1,
        positionInDish,
      })),
    ),
  };
};
