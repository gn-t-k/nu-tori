import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import { readUsualDishes, type UsualDishesReadStores } from "./read-usual-dishes";
import type { UsualDishes } from "./usual-dishes";
import { usualDishesRecordId } from "./usual-dishes-record-id";

// 推定の結果を当てたときは、推定の書き込みの口が変更を足す（openEstimationEventWrites）
export const createUsualDishesKind = (
  stores: UsualDishesReadStores,
): RecordKind<"usual_dishes", never, UsualDishes, never, "dish" | "meal" | "sent_text"> =>
  createServerOnlyKind({
    name: "usual_dishes",
    follows: {
      sources: ["dish", "meal", "sent_text"],
      afterSourceApplied: () => [usualDishesRecordId],
    },
    whenGone: "absence",
    find: (recordId) => (recordId === usualDishesRecordId ? readUsualDishes(stores) : undefined),
  });
