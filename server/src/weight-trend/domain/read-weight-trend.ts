import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";
import { computeWeightTrend } from "./compute-weight-trend";
import { readDailyWeights } from "./read-daily-weights";
import type { WeightTrend } from "./weight-trend";

export const readWeightTrend = (
  weightRecordStore: Pick<WeightRecordStore, "findAllInMeasuredOrder">,
): WeightTrend => computeWeightTrend(readDailyWeights(weightRecordStore));
