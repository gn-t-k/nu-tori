import type { SyncRequestContext } from "../../domain/sync-request-context";
import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { WeightRecordStore } from "../../weight-record/domain/weight-record-store";
import { relearnUsualWeighingTime } from "./relearn-usual-weighing-time";
import type { UsualWeighingTime } from "./usual-weighing-time";
import type { UsualWeighingTimeStore } from "./usual-weighing-time-store";

export const createUsualWeighingTimeKind = (dependencies: {
  store: UsualWeighingTimeStore;
  weightRecordStore: Pick<WeightRecordStore, "findMeasuredBetween">;
  request: SyncRequestContext;
}): RecordKind<"usual_weighing_time", never, UsualWeighingTime, never, "weight_record"> =>
  createServerOnlyKind({
    name: "usual_weighing_time",
    follows: {
      source: "weight_record",
      afterSourceApplied: (receiptId) => {
        const relearnedId = relearnUsualWeighingTime(
          dependencies.store,
          {
            findWeightRecordsMeasuredBetween: dependencies.weightRecordStore.findMeasuredBetween,
            now: dependencies.request.receivedAt,
            latestTimeZone: dependencies.request.timeZone,
          },
          receiptId,
        );
        return relearnedId === undefined ? [] : [relearnedId];
      },
    },
    whenGone: "never",
    find: (recordId) => {
      const usualWeighingTime = dependencies.store.find();
      return usualWeighingTime?.id === recordId ? usualWeighingTime : undefined;
    },
  });
