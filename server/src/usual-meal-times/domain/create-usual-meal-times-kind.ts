import type { RecordKindStores } from "../../domain/record-kind-stores";
import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import { readUsualMealTimes } from "./read-usual-meal-times";
import type { UsualMealTimes } from "./usual-meal-times";
import { usualMealTimesRecordId } from "./usual-meal-times-record-id";

export const createUsualMealTimesKind = (
  stores: Pick<RecordKindStores, "meal" | "missingMealQuestion">,
): RecordKind<"usual_meal_times", never, UsualMealTimes, never, SourceRecordType> =>
  createServerOnlyKind({
    name: "usual_meal_times",
    follows: {
      sources: ["meal", "missing_meal_question", "sent_text"],
      afterSourceApplied: () => [usualMealTimesRecordId],
    },
    whenGone: "absence",
    find: (recordId) =>
      recordId === usualMealTimesRecordId ? readUsualMealTimes(stores) : undefined,
  });

type SourceRecordType = "meal" | "missing_meal_question" | "sent_text";
