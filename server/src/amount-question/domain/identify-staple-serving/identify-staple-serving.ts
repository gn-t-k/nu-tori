import type { Ingredient } from "../../../ingredient/domain/ingredient";
import type { StapleServing } from "../staple-serving";
import { staplePortionNames, staplePortions } from "../staple-portions";

export const identifyStapleServing = (
  dish: { name: string; ingredientCount: number },
  ingredient: Pick<Ingredient, "quantity" | "unit" | "nutrientSource">,
): StapleServing | undefined => {
  if (ingredient.nutrientSource.type !== "food_composition" || hasFixedPortion.test(dish.name)) {
    return undefined;
  }
  const { foodNumber } = ingredient.nutrientSource;
  const matched = staplePortionNames.find((name) =>
    staplePortions[name].foodNumbers.includes(foodNumber),
  );
  if (matched === undefined) {
    return undefined;
  }
  if (matched === "sliced_bread") {
    return ingredient.unit === "枚" && Number.isInteger(ingredient.quantity)
      ? { portion: matched, servingCount: ingredient.quantity }
      : undefined;
  }
  if (matched === "rice_in_bowl" || matched === "rice_on_plate") {
    return {
      portion:
        dish.ingredientCount === 1 || namedAfterRice.test(dish.name)
          ? "rice_in_bowl"
          : "rice_on_plate",
      servingCount: 1,
    };
  }
  return { portion: matched, servingCount: 1 };
};

// 握る・詰める・はさむ・水で煮る料理は、軽め・ふつう・大盛りの g が合わない
const hasFixedPortion =
  /おにぎり|おむすび|寿司|ずし|すし|鮨|弁当|粥|がゆ|雑炊|おじや|リゾット|サンド|バーガー|カップ/;

const namedAfterRice = /^(ご飯|ごはん|白米|白飯|玄米|雑穀米|麦ご飯|ライス)/;
