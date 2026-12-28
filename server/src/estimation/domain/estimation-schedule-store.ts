import type { RecordId } from "../../domain/record-id";
import type { EstimationTarget } from "./estimation-target";

export type EstimationScheduleStore = {
  hasScheduleOfMeal: (mealId: RecordId) => boolean;
  findWaitingSchedules: (dueBy: Date | undefined) => WaitingSchedule[];
  findHeldTargets: () => EstimationTarget[];
};

export type WaitingSchedule = {
  scheduleId: string;
  target: EstimationTarget;
  dueAt: Date;
  countedOn: string;
};
