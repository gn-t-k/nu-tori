import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import type { MealCorrection } from "../../../ai-utterance/domain/meal-correction";
import { isAcceptableLabel } from "../../../domain/is-acceptable-label";
import {
  type AcceptedRange,
  isWithinAcceptedRange,
} from "../../../domain/is-within-accepted-range";
import type {
  CorrectableDish,
  CorrectableIngredient,
  CorrectableMeal,
  CorrectableQuantity,
} from "../correctable-meal";
import type { MealCorrectionAnswer, MealCorrectionChange } from "../meal-correction-answer";

export const planMealCorrections = (
  meals: readonly CorrectableMeal[],
  answers: readonly MealCorrectionAnswer[],
): R.Result<MealCorrection[], UnknownMealCorrectionTargetError> => {
  const names = new Map(
    meals.flatMap(({ dishes }) =>
      dishes.flatMap((dish) =>
        [dish, ...dish.ingredients].map(({ number, name }) => [number, name] as const),
      ),
    ),
  );
  if (answers.some(({ number, name }) => names.get(number) !== name)) {
    return R.fail(new UnknownMealCorrectionTargetError());
  }
  const changes: Changes = new Map(
    answers.toReversed().map((answer) => [answer.number, treatZeroAsRemoval(answer)]),
  );
  return R.succeed(meals.flatMap(({ dishes }) => planMeal(dishes, changes)));
};

export class UnknownMealCorrectionTargetError extends ErrorFactory({
  name: "UnknownMealCorrectionTargetError",
  message: "直せる料理と材料の一覧に無い番号と名前の組を答えた",
}) {}

type Changes = ReadonlyMap<number, MealCorrectionChange>;

const treatZeroAsRemoval = (change: MealCorrectionChange): MealCorrectionChange =>
  change.change === "set" && change.quantity === 0 ? { change: "remove" } : change;

const planMeal = (dishes: readonly CorrectableDish[], changes: Changes): MealCorrection[] => {
  const corrections = dishes.map((dish) => planDish(dish, changes));
  const removesEveryDish = corrections.every(([first]) => first?.type === "dish_deletion");
  return removesEveryDish ? [] : corrections.flat();
};

const planDish = (dish: CorrectableDish, changes: Changes): MealCorrection[] => {
  const ingredientChanges = dish.ingredients.map(({ number }) => changes.get(number));
  const correction =
    correctDish(dish, changes.get(dish.number)) ??
    correctDish(dish, mergeIngredientChanges(ingredientChanges));
  return correction === undefined
    ? dish.ingredients.flatMap(
        (ingredient) => correctIngredient(ingredient, changes.get(ingredient.number)) ?? [],
      )
    : [correction];
};

const mergeIngredientChanges = (
  changes: readonly (MealCorrectionChange | undefined)[],
): MealCorrectionChange | undefined => {
  const [first] = changes;
  return first !== undefined && changes.every((change) => isSameForWholeDish(first, change))
    ? first
    : undefined;
};

const isSameForWholeDish = (
  a: MealCorrectionChange,
  b: MealCorrectionChange | undefined,
): boolean =>
  (a.change === "remove" && b?.change === "remove") ||
  (a.change === "multiply" &&
    b?.change === "multiply" &&
    a.numerator * b.denominator === b.numerator * a.denominator);

const correctDish = (
  { dishId, name, quantity }: CorrectableDish,
  change: MealCorrectionChange | undefined,
): MealCorrection | undefined =>
  match(change)
    .returnType<MealCorrection | undefined>()
    .with(undefined, () => undefined)
    .with({ change: "remove" }, () => ({ type: "dish_deletion", dishId, name }))
    .with({ change: "rename" }, (rename) => {
      const toName = rename.toName.trim();
      return toName !== name && isAcceptableLabel("dishNameTrimmedLength", toName)
        ? { type: "dish_name", dishId, name, toName }
        : undefined;
    })
    .with({ change: "multiply" }, { change: "set" }, (quantityChange) => {
      const changed = quantity && changeQuantity(quantity, quantityChange, "dishQuantity");
      return changed && { type: "dish_quantity", dishId, name, ...changed };
    })
    .exhaustive();

const correctIngredient = (
  { ingredientId, name, quantity }: CorrectableIngredient,
  change: MealCorrectionChange | undefined,
): MealCorrection | undefined =>
  match(change)
    .returnType<MealCorrection | undefined>()
    .with(undefined, { change: "rename" }, () => undefined)
    .with({ change: "remove" }, () => ({ type: "ingredient_deletion", ingredientId, name }))
    .with({ change: "multiply" }, { change: "set" }, (quantityChange) => {
      const changed = changeQuantity(quantity, quantityChange, "ingredientQuantity");
      return changed && { type: "ingredient_quantity", ingredientId, name, ...changed };
    })
    .exhaustive();

const changeQuantity = (
  { value, unit }: CorrectableQuantity,
  change: Extract<MealCorrectionChange, { change: "multiply" | "set" }>,
  range: Extract<AcceptedRange, "dishQuantity" | "ingredientQuantity">,
): { unit: string; fromQuantity: number; toQuantity: number } | undefined => {
  const toQuantity = roundToHundredth(
    match(change)
      .with({ change: "set" }, ({ quantity }) => quantity)
      .with({ change: "multiply" }, ({ numerator, denominator }) =>
        denominator > 0 ? (value * numerator) / denominator : value,
      )
      .exhaustive(),
  );
  return toQuantity !== roundToHundredth(value) && isWithinAcceptedRange(range, toQuantity)
    ? { unit, fromQuantity: value, toQuantity }
    : undefined;
};

const roundToHundredth = (value: number): number => Math.round(value * 100) / 100;
