import type { RecordId } from "../record-id";
import type { CurrentRecord } from "./current-record";

export type LedgerChange<TRecordType extends string, TValue> = {
  sequence: number;
  recordType: TRecordType;
  recordId: RecordId;
  current: CurrentRecord<TValue>;
};
