import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readMissingMealAnswers } from "../../missing-meal-question/domain/read-missing-meal-answers";
import { learnUsualMealTimes } from "./learn-usual-meal-times";
import type { UsualMealTimes } from "./usual-meal-times";

export const readUsualMealTimes = (
  stores: Pick<RecordKindStores, "meal" | "missingMealQuestion">,
): UsualMealTimes | undefined => {
  const latestEatenAt = stores.meal.findLatestEatenAt();
  if (latestEatenAt === undefined) {
    return undefined;
  }
  const rangeDays = 14;
  return learnUsualMealTimes(
    stores.meal.findEatenBetween(
      new Date(latestEatenAt.getTime() - rangeDays * millisecondsPerDay),
      latestEatenAt,
    ),
    readMissingMealAnswers(stores.missingMealQuestion),
  );
};
