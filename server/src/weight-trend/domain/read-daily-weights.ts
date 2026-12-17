import { computeDailyRepresentativeWeights } from "../../weight-record/domain/compute-daily-representative-weights";
import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";

export const readDailyWeights = (
  weightRecordStore: Pick<WeightRecordStore, "findAllInMeasuredOrder">,
): { calendarDay: string; weightKg: number }[] =>
  computeDailyRepresentativeWeights(weightRecordStore.findAllInMeasuredOrder()).map(
    ({ calendarDay, weightRecord }) => ({ calendarDay, weightKg: weightRecord.weightKg }),
  );
