import { R } from "@praha/byethrow";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import type { RecordId } from "../../domain/record-id";
import type { MealWrite, ReadDishContents } from "../../meal/domain/meal-write";
import { deriveRecordId } from "./derive-record-id";
import { isAcceptableTimestamp } from "./is-acceptable-timestamp";
import { type ParsedReadDish, parseReadDishes } from "./parse-read-dishes";
import type { ReadMealRequest } from "./read-meal-request";
import { type ReadMealProblem, ReadMealUnacceptableError } from "./read-meal-unacceptable-error";

export const composeReadMealWrite = (
  request: ReadMealRequest,
  { now, timeZone }: { now: Date; timeZone: string },
): R.ResultAsync<Extract<MealWrite, { type: "create_read_meal" }>, ReadMealUnacceptableError> =>
  R.pipe(
    R.collect({
      eatenAt: parseEatenAt(request.eatenAt, now),
      dishes: parseReadDishes(request.dishes),
    }),
    R.mapError((problems) => new ReadMealUnacceptableError({ problems: problems.flat() })),
    R.andThen(async ({ eatenAt, dishes }) => {
      const mealId = await deriveRecordId(
        "read_meal",
        request.clientId,
        request.requestId,
        // 省いた時刻は、やり直しで変わる今の時刻でなく、省いたこととして種に入れる
        request.eatenAt?.getTime() ?? null,
        dishes.map(toSeed),
      );
      return R.succeed({
        id: await deriveRecordId("create_read_meal", mealId),
        type: "create_read_meal" as const,
        meal: {
          id: mealId,
          eatenAt,
          eatenAtUtcOffsetSeconds: computeUtcOffsetSeconds(eatenAt, timeZone),
          sentAt: now,
          sentTimeZone: timeZone,
        },
        dishes: await Promise.all(
          dishes.map((dish, positionInMeal) => identifyDish(dish, { mealId, positionInMeal })),
        ),
      });
    }),
  );

const parseEatenAt = (
  eatenAt: Date | undefined,
  now: Date,
): R.Result<Date, Extract<ReadMealProblem, { type: "eaten_at_out_of_range" }>> =>
  eatenAt === undefined || isAcceptableTimestamp(eatenAt)
    ? R.succeed(eatenAt ?? now)
    : R.fail({ type: "eaten_at_out_of_range" });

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
): Promise<ReadDishContents> => {
  const dishId = await deriveRecordId("dish", placement.mealId, placement.positionInMeal);
  return {
    dish: { id: dishId, ...placement, name, quantity: { value: quantity, unit } },
    ingredients: await Promise.all(
      ingredients.map(async ({ grams, ...ingredient }, positionInDish) => ({
        ...ingredient,
        id: await deriveRecordId("ingredient", dishId, positionInDish),
        dishId,
        quantity: grams,
        unit: "g",
        edibleGramsPerUnit: 1,
        positionInDish,
      })),
    ),
  };
};
