import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";
import { readWeightTrend } from "./read-weight-trend";
import type { WeightTrend } from "./weight-trend";
import { weightTrendRecordId } from "./weight-trend-record-id";

export const createWeightTrendKind = (
  weightRecordStore: WeightRecordStore,
): RecordKind<"weight_trend", never, WeightTrend, never, "weight_record"> =>
  createServerOnlyKind({
    name: "weight_trend",
    follows: { sources: ["weight_record"], afterSourceApplied: () => [weightTrendRecordId] },
    whenGone: "absence",
    find: () => {
      const weightTrend = readWeightTrend(weightRecordStore);
      return weightTrend.length === 0 ? undefined : weightTrend;
    },
  });
