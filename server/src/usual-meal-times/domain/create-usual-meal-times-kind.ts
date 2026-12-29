import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { MealStore } from "../../meal/domain/meal-store";
import { readUsualMealTimes } from "./read-usual-meal-times";
import type { UsualMealTimes } from "./usual-meal-times";
import { usualMealTimesRecordId } from "./usual-meal-times-record-id";

export const createUsualMealTimesKind = (
  store: Pick<MealStore, "findLatestEatenAt" | "findEatenBetween">,
): RecordKind<"usual_meal_times", never, UsualMealTimes, never, "meal" | "sent_text"> =>
  createServerOnlyKind({
    name: "usual_meal_times",
    follows: { sources: ["meal", "sent_text"], afterSourceApplied: () => [usualMealTimesRecordId] },
    whenGone: "absence",
    find: (recordId) =>
      recordId === usualMealTimesRecordId ? readUsualMealTimes(store) : undefined,
  });
