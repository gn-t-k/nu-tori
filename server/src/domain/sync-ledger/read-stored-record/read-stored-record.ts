import type { RecordId } from "../../record-id";
import type { CurrentRecord } from "../current-record";

export const readStoredRecord = <TValue>(
  store: {
    find: (recordId: RecordId) => TValue | undefined;
    hasDeletion: (recordId: RecordId) => boolean;
  },
  recordId: RecordId,
): CurrentRecord<TValue> => {
  const value = store.find(recordId);
  if (value !== undefined) {
    return { status: "value", value };
  }
  return store.hasDeletion(recordId) ? { status: "deleted" } : { status: "absent" };
};
