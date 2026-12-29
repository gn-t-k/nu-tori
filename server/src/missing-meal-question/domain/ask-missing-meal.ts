import { isAppVersionAtLeast } from "../../domain/is-app-version-at-least";
import { generateRecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { RecordedEnergyIntake } from "../../expenditure-estimate/domain/recorded-energy-intake";
import { chooseMissingMealQuestion } from "./choose-missing-meal-question";

export const askMissingMeal = (
  stores: Pick<RecordKindStores, "latestAppVersion" | "missingMealQuestion">,
  addChange: (change: RecordChangeTarget<"missing_meal_question">) => void,
  week: {
    reviewedMonday: string;
    startedUsingOn: string | undefined;
    recordedEnergyIntakes: readonly RecordedEnergyIntake[];
  },
): boolean => {
  if (!isAppVersionAtLeast(stores.latestAppVersion.find() ?? "", [2, 1, 0])) {
    return false;
  }
  const question = chooseMissingMealQuestion({
    ...week,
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
