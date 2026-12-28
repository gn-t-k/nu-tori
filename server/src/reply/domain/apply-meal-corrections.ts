import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import type { CorrectedDishSnapshot } from "../../ai-utterance/domain/corrected-dish-snapshot";
import type { MealCorrection } from "../../ai-utterance/domain/meal-correction";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordChangeWrites } from "../../domain/record-change-writes";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { AppendedWriteRejectedError } from "../../domain/sync-ledger/create-sync-ledger";
import type { SyncWrite } from "../../domain/sync-write";
import type { UsageEvent } from "../../domain/usage-event";
import type { MealContents } from "../../meal/domain/meal-contents";
import { readMealContents } from "../../meal/domain/read-meal-contents";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { CorrectableMeal } from "./correctable-meal";

export const applyMealCorrections = (
  appendSyncWrites: RecordChangeWrites["appendSyncWrites"],
  stores: RecordKindStores,
  {
    sentText,
    corrections,
    correctableMeals,
    appliedAt,
  }: {
    sentText: Pick<SentText, "id" | "timeZone">;
    corrections: readonly MealCorrection[];
    correctableMeals: readonly CorrectableMeal[];
    appliedAt: Date;
  },
): R.Result<
  { usageEvents: UsageEvent[]; snapshots: CorrectedDishSnapshot[] },
  MealsChangedSinceContextError | AppendedWriteRejectedError
> => {
  if (corrections.length === 0) {
    return R.succeed({ usageEvents: [], snapshots: [] });
  }
  const correctedMealIds = new Set(corrections.map(({ mealId }) => mealId));
  const correctedMeals = correctableMeals
    .filter(({ mealId }) => correctedMealIds.has(mealId))
    .map((meal) => ({ meal, contents: readMealContents(stores, meal.mealId) }));
  if (!correctedMeals.every(({ meal, contents }) => isUnchanged(meal, contents))) {
    return R.fail(new MealsChangedSinceContextError());
  }
  const dishes: DishContentsById = new Map(
    correctedMeals.flatMap(({ contents }) =>
      (contents?.dishes ?? []).map((dish) => [dish.dish.id, dish] as const),
    ),
  );
  const restoredByServer = new Set(
    corrections.filter(isRestoredByServer).map(({ dishId }) => dishId),
  );
  return R.pipe(
    appendSyncWrites(
      stores,
      { receivedAt: appliedAt, timeZone: sentText.timeZone },
      { recordType: "sent_text", recordId: sentText.id },
      corrections.map((correction) => toWrite(correction, dishes)),
    ),
    R.map((usageEvents) => ({
      usageEvents,
      snapshots: [...restoredByServer].map((dishId) =>
        takeSnapshot(stores, findDishContents(dishes, dishId)),
      ),
    })),
  );
};

export class MealsChangedSinceContextError extends ErrorFactory({
  name: "MealsChangedSinceContextError",
  message: "返事を作るあいだに、直す食事の料理か材料が変わった",
}) {}

type DishContents = MealContents["dishes"][number];

type DishContentsById = ReadonlyMap<RecordId, DishContents>;

const isUnchanged = (
  { dishes }: CorrectableMeal,
  contents: MealContents | undefined,
): contents is MealContents =>
  contents?.estimation === "settled" &&
  contents.dishes.length === dishes.length &&
  contents.dishes.every(({ dish }, index) => {
    const known = dishes[index];
    return known?.dishId === dish.id && known.version === dish.version;
  });

// 量だけを直した料理は端末が戻す（docs/agents/shared-rules.md）
const isRestoredByServer = ({ type }: MealCorrection): boolean =>
  match(type)
    .with("dish_name", "dish_deletion", "ingredient_deletion", () => true)
    .with("dish_quantity", "ingredient_quantity", () => false)
    .exhaustive();

const toWrite = (correction: MealCorrection, dishes: DishContentsById): SyncWrite => {
  const id = generateRecordId();
  return match(correction)
    .returnType<SyncWrite>()
    .with({ type: "dish_quantity" }, ({ dishId, name, toQuantity }) => {
      const { dish, ingredients } = findDishContents(dishes, dishId);
      if (dish.quantity === undefined) {
        throw new Error(`量の無い料理の量は直せない: ${dishId}`);
      }
      const ratio = toQuantity / dish.quantity.value;
      return {
        id,
        type: "update_dish",
        dishId,
        name,
        quantity: {
          value: toQuantity,
          proportionedIngredients: ingredients.map((ingredient) => ({
            ingredientId: ingredient.id,
            quantity: ingredient.quantity * ratio,
          })),
        },
      };
    })
    .with({ type: "dish_name" }, ({ dishId, toName }) => ({
      id,
      type: "update_dish",
      dishId,
      name: toName,
      quantity: undefined,
    }))
    .with({ type: "dish_deletion" }, ({ dishId }) => ({ id, type: "delete_dish", dishId }))
    .with({ type: "ingredient_quantity" }, ({ ingredientId, toQuantity }) => ({
      id,
      type: "update_ingredient",
      ingredientId,
      quantity: toQuantity,
    }))
    .with({ type: "ingredient_deletion" }, ({ ingredientId }) => ({
      id,
      type: "delete_ingredient",
      ingredientId,
    }))
    .exhaustive();
};

const takeSnapshot = (
  stores: Pick<RecordKindStores, "dish">,
  { dish, ingredients }: DishContents,
): CorrectedDishSnapshot => ({
  dish,
  ingredients,
  afterCorrection: stores.dish.exists(dish.id)
    ? { state: "remaining", editCount: stores.dish.countEdits(dish.id) }
    : { state: "deleted" },
});

const findDishContents = (dishes: DishContentsById, dishId: RecordId): DishContents => {
  const contents = dishes.get(dishId);
  if (contents === undefined) {
    throw new Error(`直す料理が、直す食事に無い: ${dishId}`);
  }
  return contents;
};
