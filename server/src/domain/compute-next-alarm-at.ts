import { accountAlarmJobs } from "./account-alarm-jobs";
import { computeEarliestAlarmAt } from "./compute-earliest-alarm-at";
import type { RecordKindStores } from "./record-kind-stores";

export const computeNextAlarmAt = (stores: RecordKindStores, now: Date): Date | undefined =>
  computeEarliestAlarmAt(accountAlarmJobs, stores, now);
