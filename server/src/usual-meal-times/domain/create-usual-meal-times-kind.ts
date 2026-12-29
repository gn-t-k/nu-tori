import { computedRecordKinds } from "../../domain/computed-record-kinds";
import { createComputedKind } from "../../domain/create-computed-kind";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { readUsualMealTimes } from "./read-usual-meal-times";

export const createUsualMealTimesKind = (
  stores: Pick<RecordKindStores, "meal" | "missingMealQuestion">,
) => createComputedKind(computedRecordKinds.usualMealTimes, () => readUsualMealTimes(stores));
