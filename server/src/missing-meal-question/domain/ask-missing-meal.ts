import { addDays } from "../../domain/add-days";
import { isAppVersionAtLeast } from "../../domain/is-app-version-at-least";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { chooseMissingMealQuestion } from "./choose-missing-meal-question";
import { readRecordedMealSlots } from "./read-recorded-meal-slots";

export const askMissingMeal = (
  stores: Pick<RecordKindStores, "latestAppVersion" | "meal" | "missingMealQuestion">,
  addChange: (change: RecordChangeTarget<"missing_meal_question">) => void,
  week: {
    reviewedMonday: string;
    startedUsingOn: string | undefined;
  },
): boolean => {
  if (!isAppVersionAtLeast(stores.latestAppVersion.find() ?? "", [2, 0, 0])) {
    return false;
  }
  const question = chooseMissingMealQuestion({
    ...week,
    recordedMealSlots: readRecordedMealSlots(
      stores.meal,
      new Date(`${addDays(week.reviewedMonday, -29)}T00:00:00Z`),
      new Date(`${addDays(week.reviewedMonday, 1)}T00:00:00Z`),
    ),
    askedQuestions: stores.missingMealQuestion.findAll(),
  });
  if (question === undefined) {
    return false;
  }
  const id = generateRecordId();
  stores.missingMealQuestion.insert({ id, askedOn: week.reviewedMonday, ...question });
  addChange({ recordType: "missing_meal_question", recordId: id });
  return true;
};
