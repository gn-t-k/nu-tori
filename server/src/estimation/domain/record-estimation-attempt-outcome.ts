import { generateRecordId, type RecordId } from "../../domain/record-id";
import { askAmount } from "../../amount-question/domain/ask-amount";
import type { DishEstimationApplication, NewDish } from "../../dish/domain/dish";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordType } from "../../domain/record-type";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import type { NewIngredient } from "../../ingredient/domain/ingredient";
import type { Meal } from "../../meal/domain/meal";
import type { BegunEstimationAttempt } from "./begin-estimation-attempts";
import { abandonEstimation } from "./abandon-estimation";
import { addEstimatedIngredient } from "./add-estimated-ingredient";
import { applyDishEstimation } from "./apply-dish-estimation";
import type { EstimatedDish } from "./estimated-dish";
import type { EstimatedWrittenMeals, EstimationAttemptOutcome } from "./estimation-attempt-outcome";
import type { EstimationWrites } from "./estimation-writes";
import { hasExhaustedEstimationAttempts } from "./has-exhausted-estimation-attempts";

export const recordEstimationAttemptOutcome = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "dish" | "estimation" | "ingredient" | "meal"> &
    Parameters<typeof askAmount>[0],
  attempt: BegunEstimationAttempt,
  outcome: EstimationAttemptOutcome,
  endedAt: Date,
): UsageEvent[] =>
  writeRecordChanges(({ addChange, estimation: writes }) => {
    const { estimationId } = attempt;
    const target = stores.estimation.findTargetOfEstimation(estimationId);
    writes.recordAttemptResult({
      attemptId: attempt.attemptId,
      target,
      endedAt,
      conclusion: outcome,
    });
    const attemptEnded: UsageEvent = {
      name: "estimation_attempt_ended",
      result: outcome.result,
      identifyDishesUsage: outcome.usage.identifyDishes,
      matchShopItemsUsage: outcome.usage.matchShopItems,
      matchIngredientsUsage: outcome.usage.matchIngredients,
    };
    if (target === undefined) {
      return [attemptEnded];
    }
    if (outcome.result === "succeeded") {
      if (target.type === "dish") {
        const [estimated] = outcome.dishes;
        const ended = writes.complete({
          estimationId,
          target,
          completedAt: endedAt,
          dishCount: outcome.dishes.length,
          ingredients: estimated?.ingredients ?? [],
        });
        const { dishId, addition } = target;
        if (addition === undefined) {
          applyDishEstimation(stores, addChange, { dishId, estimationId, estimated });
          return [attemptEnded, ended];
        }
        const [ingredient] = estimated?.ingredients ?? [];
        if (ingredient !== undefined) {
          addEstimatedIngredient(stores.ingredient, addChange, {
            dishId,
            addition,
            estimated: ingredient,
          });
        }
        return [attemptEnded, ended];
      }
      const estimatedDishes = [
        ...outcome.dishes,
        ...(outcome.writtenMeals?.laterMeals.flatMap(({ dishes }) => dishes) ?? []),
      ];
      const ended = writes.complete({
        estimationId,
        target,
        completedAt: endedAt,
        dishCount: estimatedDishes.length,
        ingredients: estimatedDishes.flatMap(({ ingredients }) => ingredients),
      });
      insertEstimatedDishes(stores, addChange, target.mealId, estimationId, outcome.dishes);
      const laterMealIds =
        outcome.writtenMeals === undefined
          ? []
          : recordWrittenMeals(stores, writes, addChange, {
              mealId: target.mealId,
              estimationId,
              writtenMeals: outcome.writtenMeals,
            });
      const asked = [target.mealId, ...laterMealIds]
        .toReversed()
        .some((mealId) => askAmount(stores, addChange, mealId, endedAt));
      return asked
        ? [attemptEnded, ended, { name: "amount_question_asked" }]
        : [attemptEnded, ended];
    }
    if (hasExhaustedEstimationAttempts(target, stores.estimation.findAttempts(estimationId))) {
      return [
        attemptEnded,
        abandonEstimation(stores, writes, addChange, {
          estimationId,
          target,
          abandonedAt: endedAt,
        }),
      ];
    }
    return [attemptEnded];
  });

const insertEstimatedDishes = (
  stores: Pick<RecordKindStores, "dish" | "ingredient">,
  addChange: (change: RecordChangeTarget<RecordType>) => void,
  mealId: RecordId,
  estimationId: string,
  estimated: readonly EstimatedDish[],
): void => {
  const { dishes, applications, ingredients } = toRecords(mealId, estimationId, estimated);
  for (const dish of dishes) {
    stores.dish.insert(dish);
  }
  for (const application of applications) {
    stores.dish.insertEstimationApplication(application);
  }
  for (const ingredient of ingredients) {
    stores.ingredient.insert(ingredient);
  }
  for (const { id } of dishes) {
    addChange({ recordType: "dish", recordId: id });
  }
  for (const { id } of ingredients) {
    addChange({ recordType: "ingredient", recordId: id });
  }
};

const recordWrittenMeals = (
  stores: Pick<RecordKindStores, "dish" | "ingredient" | "meal">,
  writes: EstimationWrites,
  addChange: (change: RecordChangeTarget<RecordType>) => void,
  {
    mealId,
    estimationId,
    writtenMeals,
  }: { mealId: RecordId; estimationId: string; writtenMeals: EstimatedWrittenMeals },
): RecordId[] => {
  const first = stores.meal.find(mealId);
  if (first === undefined) {
    throw new Error(`推定の予定につながっている食事が無い: ${mealId}`);
  }
  writes.estimateMealEatenAt({ estimationId, eatenAt: writtenMeals.eatenAt });
  if (stores.meal.find(mealId)?.eatenAt.getTime() !== first.eatenAt.getTime()) {
    addChange({ recordType: "meal", recordId: mealId });
  }
  return writtenMeals.laterMeals.map(({ eatenAt, dishes }) => {
    const meal: Meal = {
      id: generateRecordId(),
      eatenAt,
      eatenAtUtcOffsetSeconds: computeUtcOffsetSeconds(eatenAt, first.sentTimeZone),
      sentAt: first.sentAt,
      sentTimeZone: first.sentTimeZone,
      entryMethod: "written",
      photoIds: [],
      sentTextId: first.sentTextId,
    };
    stores.meal.insert(meal);
    addChange({ recordType: "meal", recordId: meal.id });
    writes.recordCreatedMeal({ mealId: meal.id, estimationId });
    insertEstimatedDishes(stores, addChange, meal.id, estimationId, dishes);
    return meal.id;
  });
};

const toRecords = (
  mealId: RecordId,
  estimationId: string,
  estimated: readonly EstimatedDish[],
): {
  dishes: NewDish[];
  applications: DishEstimationApplication[];
  ingredients: NewIngredient[];
} => {
  const withIds = estimated.map(({ ingredients, name, quantity, unit }, index) => {
    const dishId = generateRecordId();
    return {
      dish: { id: dishId, mealId, name, positionInMeal: index },
      application: { dishId, estimationId, estimatedQuantity: { quantity, unit } },
      ingredients: ingredients.map((ingredient, positionInDish) => ({
        ...ingredient,
        id: generateRecordId(),
        dishId,
        estimationId,
        positionInDish,
      })),
    };
  });
  return {
    dishes: withIds.map(({ dish }) => dish),
    applications: withIds.map(({ application }) => application),
    ingredients: withIds.flatMap(({ ingredients }) => ingredients),
  };
};
