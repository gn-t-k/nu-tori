import { generateRecordId, type RecordId } from "../../domain/record-id";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import type { WriteReceiptId } from "../../domain/sync-ledger/create-sync-ledger";
import { learnUsualWeighingTime, usualWeighingTimeRangeDays } from "./learn-usual-weighing-time";
import type { UsualWeighingTimeStore } from "./usual-weighing-time-store";

export const relearnUsualWeighingTime = (
  store: UsualWeighingTimeStore,
  input: {
    findWeightRecordsMeasuredBetween: (from: Date, to: Date) => readonly WeightRecordTime[];
    now: Date;
    latestTimeZone: string | undefined;
  },
  receiptId: WriteReceiptId,
): RecordId | undefined => {
  const timeZoneMarginDays = 2;
  const weightRecords = input
    .findWeightRecordsMeasuredBetween(
      new Date(
        input.now.getTime() -
          (usualWeighingTimeRangeDays + timeZoneMarginDays) * millisecondsPerDay,
      ),
      new Date(input.now.getTime() + (1 + timeZoneMarginDays) * millisecondsPerDay),
    )
    .toSorted((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime());
  const timeZone = input.latestTimeZone ?? weightRecords.at(-1)?.timeZone;
  if (timeZone === undefined) {
    return undefined;
  }
  const learned = learnUsualWeighingTime({
    weightRecords,
    now: input.now,
    timeZone,
  });
  const current = store.find();
  if (learned === undefined || learned === current?.minuteOfDay) {
    return undefined;
  }
  const id = current?.id ?? generateRecordId();
  if (current === undefined) {
    store.insert(id);
  }
  store.insertChange(receiptId, learned);
  return id;
};

type WeightRecordTime = { id: RecordId; measuredAt: Date; timeZone: string };
