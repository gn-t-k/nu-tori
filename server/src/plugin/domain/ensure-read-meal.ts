import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import type { RecordId } from "../../domain/record-id";
import type { MealStore } from "../../meal/domain/meal-store";

export const ensureReadMeal = (
  store: Pick<MealStore, "find">,
  mealId: RecordId,
): R.Result<void, MealNotFoundError | MealNotReadByPluginError> => {
  const meal = store.find(mealId);
  if (meal === undefined) {
    return R.fail(new MealNotFoundError());
  }
  return meal.entryMethod === "read_by_plugin"
    ? R.succeed()
    : R.fail(new MealNotReadByPluginError());
};

export class MealNotFoundError extends ErrorFactory({
  name: "MealNotFoundError",
  message: "消す食事が無い",
}) {}

export class MealNotReadByPluginError extends ErrorFactory({
  name: "MealNotReadByPluginError",
  message: "アプリで記録した食事は、プラグインから消せない",
}) {}
