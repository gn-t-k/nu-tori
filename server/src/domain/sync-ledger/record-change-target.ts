import type { RecordId } from "../record-id";

export type RecordChangeTarget<TRecordType extends string> = {
  recordType: TRecordType;
  recordId: RecordId;
};
