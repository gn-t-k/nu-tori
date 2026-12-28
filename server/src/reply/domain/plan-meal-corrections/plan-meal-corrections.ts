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
): R.Result<
  MealCorrection[],
  UnknownMealCorrectionTargetError | UnacceptableMealCorrectionsError
> => {
  const targets = new Map(
    meals.flatMap(({ dishes }) =>
      dishes.flatMap((dish) =>
        [dish, ...dish.ingredients].map((target) => [target.number, target] as const),
      ),
    ),
  );
  if (answers.some(({ number, name }) => targets.get(number)?.name !== name)) {
    return R.fail(new UnknownMealCorrectionTargetError());
  }
  const changes: Changes = new Map(
    answers.toReversed().map((answer) => [answer.number, treatZeroAsRemoval(answer)]),
  );
  const corrections = meals.flatMap((meal) => planMeal(meal, changes));
  const alreadyMatches = [...changes].every(([number, change]) =>
    isAlreadySo(targets.get(number), change),
  );
  return corrections.length === 0 && !alreadyMatches
    ? R.fail(new UnacceptableMealCorrectionsError())
    : R.succeed(corrections);
};

export class UnknownMealCorrectionTargetError extends ErrorFactory({
  name: "UnknownMealCorrectionTargetError",
  message: "直せる料理と材料の一覧に無い番号と名前の組を答えた",
}) {}

export class UnacceptableMealCorrectionsError extends ErrorFactory({
  name: "UnacceptableMealCorrectionsError",
  message: "答えた直しに、当てられるものが1つも無い",
}) {}

type Changes = ReadonlyMap<number, MealCorrectionChange>;

const treatZeroAsRemoval = (change: MealCorrectionChange): MealCorrectionChange =>
  change.change === "set" && change.quantity === 0 ? { change: "remove" } : change;

const isAlreadySo = (
  target: Pick<CorrectableDish, "name" | "quantity"> | undefined,
  change: MealCorrectionChange,
): boolean =>
  match(change)
    .with({ change: "remove" }, () => false)
    .with({ change: "rename" }, ({ toName }) => toName.trim() === target?.name)
    .with(
      { change: "multiply" },
      { change: "set" },
      (quantityChange) =>
        target?.quantity !== undefined &&
        computeQuantity(target.quantity.value, quantityChange) ===
          roundToHundredth(target.quantity.value),
    )
    .exhaustive();

const planMeal = ({ mealId, dishes }: CorrectableMeal, changes: Changes): MealCorrection[] => {
  const corrections = dishes.map((dish) => planDish(mealId, dish, changes));
  const removesEveryDish = corrections.every(([first]) => first?.type === "dish_deletion");
  return removesEveryDish ? [] : corrections.flat();
};

const planDish = (
  mealId: CorrectableMeal["mealId"],
  dish: CorrectableDish,
  changes: Changes,
): MealCorrection[] => {
  const ingredientChanges = dish.ingredients.map(({ number }) => changes.get(number));
  const correction =
    correctDish(mealId, dish, changes.get(dish.number)) ??
    correctDish(mealId, dish, mergeIngredientChanges(ingredientChanges));
  return correction === undefined
    ? dish.ingredients.flatMap(
        (ingredient) =>
          correctIngredient(mealId, dish, ingredient, changes.get(ingredient.number)) ?? [],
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
  mealId: CorrectableMeal["mealId"],
  { dishId, name, quantity }: CorrectableDish,
  change: MealCorrectionChange | undefined,
): MealCorrection | undefined => {
  const target = { mealId, dishId, name };
  return match(change)
    .returnType<MealCorrection | undefined>()
    .with(undefined, () => undefined)
    .with({ change: "remove" }, () => ({ type: "dish_deletion", ...target }))
    .with({ change: "rename" }, (rename) => {
      const toName = rename.toName.trim();
      return toName !== name && isAcceptableLabel("dishNameTrimmedLength", toName)
        ? { type: "dish_name", ...target, toName }
        : undefined;
    })
    .with({ change: "multiply" }, { change: "set" }, (quantityChange) => {
      const changed = quantity && changeQuantity(quantity, quantityChange, "dishQuantity");
      return changed && { type: "dish_quantity", ...target, ...changed };
    })
    .exhaustive();
};

const correctIngredient = (
  mealId: CorrectableMeal["mealId"],
  { dishId, name: dishName }: CorrectableDish,
  { ingredientId, name, quantity }: CorrectableIngredient,
  change: MealCorrectionChange | undefined,
): MealCorrection | undefined => {
  const target = { mealId, dishId, dishName, ingredientId, name };
  return match(change)
    .returnType<MealCorrection | undefined>()
    .with(undefined, { change: "rename" }, () => undefined)
    .with({ change: "remove" }, () => ({ type: "ingredient_deletion", ...target }))
    .with({ change: "multiply" }, { change: "set" }, (quantityChange) => {
      const changed = changeQuantity(quantity, quantityChange, "ingredientQuantity");
      return changed && { type: "ingredient_quantity", ...target, ...changed };
    })
    .exhaustive();
};

type QuantityChange = Extract<MealCorrectionChange, { change: "multiply" | "set" }>;

const changeQuantity = (
  { value, unit }: CorrectableQuantity,
  change: QuantityChange,
  range: Extract<AcceptedRange, "dishQuantity" | "ingredientQuantity">,
): { unit: string; fromQuantity: number; toQuantity: number } | undefined => {
  const toQuantity = computeQuantity(value, change);
  return toQuantity !== undefined &&
    toQuantity !== roundToHundredth(value) &&
    isWithinAcceptedRange(range, toQuantity)
    ? { unit, fromQuantity: value, toQuantity }
    : undefined;
};

const computeQuantity = (value: number, change: QuantityChange): number | undefined =>
  match(change)
    .with({ change: "set" }, ({ quantity }) => roundToHundredth(quantity))
    .with({ change: "multiply" }, ({ numerator, denominator }) =>
      denominator > 0 ? roundToHundredth((value * numerator) / denominator) : undefined,
    )
    .exhaustive();

const roundToHundredth = (value: number): number => Math.round(value * 100) / 100;
