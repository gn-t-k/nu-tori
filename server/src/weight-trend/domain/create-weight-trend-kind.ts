import { computedRecordKinds } from "../../domain/computed-record-kinds";
import { createComputedKind } from "../../domain/create-computed-kind";
import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";
import { readWeightTrend } from "./read-weight-trend";

export const createWeightTrendKind = (weightRecordStore: WeightRecordStore) =>
  createComputedKind(computedRecordKinds.weightTrend, () => {
    const weightTrend = readWeightTrend(weightRecordStore);
    return weightTrend.length === 0 ? undefined : weightTrend;
  });
