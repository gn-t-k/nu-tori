import type { RecordId } from "../../domain/record-id";
import type { UsageEvent } from "../../domain/usage-event";
import type { DishStore } from "./dish-store";

export const computeReestimatedDishEditedEvents = (
  dishStore: DishStore,
  dishId: RecordId,
  action: "corrected" | "deleted",
  editedAt: Date,
): UsageEvent[] => {
  const endedAt = dishStore.findNewestReestimationEndedAt(dishId);
  return endedAt === undefined
    ? []
    : [
        {
          name: "reestimated_dish_edited",
          action,
          secondsFromReestimationEnded: Math.round((editedAt.getTime() - endedAt.getTime()) / 1000),
        },
      ];
};
