import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import { readUsualDishes, type UsualDishesReadStores } from "./read-usual-dishes";
import type { UsualDishes } from "./usual-dishes";
import { usualDishesRecordId } from "./usual-dishes-record-id";
import { usualDishesSourceRecordTypes } from "./usual-dishes-source-record-types";

export const createUsualDishesKind = (
  stores: UsualDishesReadStores,
): RecordKind<
  "usual_dishes",
  never,
  UsualDishes,
  never,
  (typeof usualDishesSourceRecordTypes)[number] | "ai_utterance"
> =>
  createServerOnlyKind({
    name: "usual_dishes",
    follows: {
      sources: [...usualDishesSourceRecordTypes, "ai_utterance"],
      afterSourceApplied: () => [usualDishesRecordId],
    },
    whenGone: "absence",
    find: (recordId) => (recordId === usualDishesRecordId ? readUsualDishes(stores) : undefined),
  });
