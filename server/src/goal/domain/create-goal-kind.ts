import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { Goal } from "./goal";
import type { GoalStore } from "./goal-store";

export const createGoalKind = (store: GoalStore): RecordKind<"goal", never, Goal> =>
  createServerOnlyKind({ name: "goal", whenGone: "never", find: store.find });
