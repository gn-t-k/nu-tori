import { match, P } from "ts-pattern";
import { computeEstimationStatus } from "../../../estimation/domain/compute-estimation-status";
import type { ScheduledEstimationStatus } from "../../../estimation/domain/scheduled-estimation-status";
import { sortSchedulesNewestFirst } from "../../../estimation/domain/sort-schedules-newest-first";
import type { DishEstimationSchedule } from "../dish-estimation-schedule";
import type { DishEstimationStatus } from "../dish-estimation-status";

export const computeDishEstimationStatus = (
  schedules: readonly DishEstimationSchedule[],
  findLatestIngredientEnteredAt: () => Date | undefined,
): DishEstimationStatus | undefined => {
  const status = computeEstimationStatus(schedules);
  if (status === undefined) {
    return undefined;
  }
  const [newest, ...older] = sortSchedulesNewestFirst(
    schedules.filter(({ progress }) => progress !== "cancelled"),
  );
  const addition = newest?.addition;
  if (!isUnsuccessful(status)) {
    return {
      status,
      ingredientAddition:
        addition === undefined ? undefined : { name: addition.name, failed: false },
    };
  }
  const enteredAt = findLatestIngredientEnteredAt();
  if (newest !== undefined && enteredAt !== undefined && enteredAt > newest.dueAt) {
    return { status: "estimated", ingredientAddition: undefined };
  }
  if (addition === undefined) {
    return { status, ingredientAddition: undefined };
  }
  const beforeAddition = computeDishEstimationStatus(
    older.filter(({ progress }) => progress !== "deferred" && progress !== "held"),
    () => enteredAt,
  );
  return {
    status: beforeAddition?.status ?? "estimated",
    ingredientAddition: { name: addition.name, failed: true },
  };
};

const isUnsuccessful = (status: ScheduledEstimationStatus): boolean =>
  match(status)
    .with("no_dishes", "failed", () => true)
    .with(
      P.union("estimating", "deferred_to_next_day", "awaiting_subscription", "estimated"),
      () => false,
    )
    .exhaustive();
