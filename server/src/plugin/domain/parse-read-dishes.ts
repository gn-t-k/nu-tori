import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { loadFoodComposition } from "../../domain/food-composition/load-food-composition";
import { isAcceptableLabel } from "../../domain/is-acceptable-label";
import { isWithinAcceptedRange } from "../../domain/is-within-accepted-range";
import { findImpossibleNutrients } from "../../estimation/domain/find-impossible-nutrients";
import { isPositive } from "../../estimation/domain/is-positive";
import type { InitialIngredient } from "../../ingredient/domain/ingredient";
import type {
  ReadDishRequest,
  ReadIngredientRequest,
  ReadNutrientSourceRequest,
} from "./read-meal-request";
import type {
  ReadDishProblem,
  ReadIngredientProblem,
  ReadMealProblem,
} from "./read-meal-unacceptable-error";

export type ParsedReadDish = {
  name: string;
  quantity: number;
  unit: string;
  ingredients: readonly ParsedReadIngredient[];
};

export type ParsedReadIngredient = { name: string; grams: number } & Pick<
  InitialIngredient,
  "nutrientSource" | "nutrients"
>;

// 相手の AI が1度で直せるよう、最初の1つで止めず、受け付けられない値を全部返す
export const parseReadDishes = (
  dishes: readonly ReadDishRequest[],
): R.Result<ParsedReadDish[], ReadMealProblem[]> =>
  isWithinAcceptedRange("usualDishMealDishCount", dishes.length)
    ? R.pipe(
        R.collect(
          dishes.map((dish, dishIndex) =>
            R.pipe(
              parseDish(dish),
              R.mapError((problems) =>
                problems.map((problem) => ({ ...problem, dishIndex, dishName: dish.name })),
              ),
            ),
          ),
        ),
        R.mapError((problems) => problems.flat()),
      )
    : R.fail([{ type: "dish_count_out_of_range" }]);

const parseDish = (dish: ReadDishRequest): R.Result<ParsedReadDish, ReadDishProblem[]> => {
  const name = dish.name.trim();
  const unit = dish.unit.trim();
  return R.pipe(
    R.collect({
      name: accept(name, isAcceptableLabel("dishNameTrimmedLength", name), {
        type: "dish_name_out_of_range",
      }),
      quantity: accept(dish.quantity, isPositive(dish.quantity), {
        type: "dish_quantity_out_of_range",
      }),
      unit: accept(unit, isAcceptableLabel("ingredientUnitTrimmedLength", unit), {
        type: "dish_unit_out_of_range",
      }),
      ingredients: parseIngredients(dish.ingredients),
    }),
    R.mapError((problems) => problems.flat()),
  );
};

const parseIngredients = (
  ingredients: readonly ReadIngredientRequest[],
): R.Result<ParsedReadIngredient[], ReadDishProblem[]> =>
  isWithinAcceptedRange("readDishIngredientCount", ingredients.length)
    ? R.pipe(
        R.collect(
          ingredients.map((ingredient, ingredientIndex) =>
            R.pipe(
              parseIngredient(ingredient),
              R.mapError((problems) =>
                problems.map((problem) => ({
                  ...problem,
                  ingredientIndex,
                  ingredientName: ingredient.name,
                })),
              ),
            ),
          ),
        ),
        R.mapError((problems) => problems.flat()),
      )
    : R.fail([{ type: "ingredient_count_out_of_range" }]);

const parseIngredient = (
  ingredient: ReadIngredientRequest,
): R.Result<ParsedReadIngredient, ReadIngredientProblem[]> => {
  const name = ingredient.name.trim();
  return R.pipe(
    R.collect({
      name: accept(name, isAcceptableLabel("ingredientNameTrimmedLength", name), {
        type: "ingredient_name_out_of_range",
      }),
      grams: accept(ingredient.grams, isWithinAcceptedRange("readFoodGrams", ingredient.grams), {
        type: "ingredient_grams_out_of_range",
      }),
      source: parseSource(ingredient.source),
    }),
    R.map(({ source, ...parsed }) => ({ ...parsed, ...source })),
  );
};

const parseSource = (
  source: ReadNutrientSourceRequest,
): R.Result<Pick<InitialIngredient, "nutrientSource" | "nutrients">, ReadIngredientProblem> =>
  match(source)
    .returnType<
      R.Result<Pick<InitialIngredient, "nutrientSource" | "nutrients">, ReadIngredientProblem>
    >()
    .with({ type: "food_composition" }, ({ foodNumber }) => {
      const food = loadFoodComposition().findByFoodNumber(foodNumber);
      return food === undefined
        ? R.fail({ type: "food_number_not_found", foodNumber })
        : R.succeed({
            nutrientSource: { type: "food_composition", foodNumber },
            nutrients: food.nutrients,
          });
    })
    .with({ type: "nutrition_label" }, ({ basisGrams, nutrients }) =>
      isWithinAcceptedRange("readFoodGrams", basisGrams)
        ? R.pipe(
            parseNutrients(nutrients, basisGrams),
            R.map((parsed) => ({
              nutrientSource: { type: "nutrition_label" as const, labelBasisGrams: basisGrams },
              nutrients: parsed,
            })),
          )
        : R.fail({ type: "label_basis_grams_out_of_range" }),
    )
    .with({ type: "estimated" }, ({ nutrientsPer100Grams }) =>
      R.pipe(
        parseNutrients(nutrientsPer100Grams, 100),
        R.map((nutrients) => ({ nutrientSource: { type: "estimated" as const }, nutrients })),
      ),
    )
    .exhaustive();

const parseNutrients = (
  nutrients: InitialIngredient["nutrients"],
  basisGrams: number,
): R.Result<InitialIngredient["nutrients"], ReadIngredientProblem> => {
  if (Object.keys(nutrients).length === 0) {
    return R.fail({ type: "nutrients_missing" });
  }
  const impossible = findImpossibleNutrients(nutrients, basisGrams);
  return impossible.length === 0
    ? R.succeed(nutrients)
    : R.fail({ type: "nutrients_impossible", nutrients: impossible });
};

const accept = <TValue, TProblem extends ReadDishProblem | ReadIngredientProblem>(
  value: TValue,
  accepted: boolean,
  problem: TProblem,
): R.Result<TValue, TProblem> => (accepted ? R.succeed(value) : R.fail(problem));
