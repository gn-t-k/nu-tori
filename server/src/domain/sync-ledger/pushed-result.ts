import type { RecordId } from "../record-id";
import type { SyncWriteOutcome } from "../sync-write-outcome";
import type { CurrentRecord } from "./current-record";

export type PushedResult<TRecordType extends string, TValue> = {
  writeId: string;
  outcome: SyncWriteOutcome;
  rejectedRecord: RejectedRecord<TRecordType, TValue> | undefined;
};

export type RejectedRecord<TRecordType extends string, TValue> = {
  recordType: TRecordType;
  recordId: RecordId;
  current: CurrentRecord<TValue>;
};
