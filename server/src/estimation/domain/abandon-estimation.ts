import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import { applyDishEstimation } from "./apply-dish-estimation";
import type { EstimationTarget } from "./estimation-target";
import type { EstimationWrites } from "./estimation-writes";

export const abandonEstimation = (
  stores: Pick<RecordKindStores, "dish" | "ingredient">,
  writes: EstimationWrites,
  addChange: (change: RecordChangeTarget<"dish" | "ingredient">) => void,
  abandonment: { estimationId: string; target: EstimationTarget; abandonedAt: Date },
): UsageEvent => {
  const ended = writes.abandon(abandonment);
  const { estimationId, target } = abandonment;
  if (target.type === "dish" && target.addition === undefined) {
    applyDishEstimation(stores, addChange, {
      dishId: target.dishId,
      estimationId,
      estimated: undefined,
    });
  }
  return ended;
};
