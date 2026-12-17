import { match } from "ts-pattern";
import type { RecordType } from "../../domain/record-type";
import type { CurrentRecord } from "../../domain/sync-ledger/current-record";
import type { HttpRecordKind } from "./http-record-kind";
import { httpRecordKinds } from "./http-record-kinds";

export const toChangeBody = (
  recordType: RecordType,
  recordId: string,
  current: CurrentRecord<unknown>,
) => {
  const kind: HttpRecordKind = httpRecordKinds[recordType];
  return match(current)
    .with({ status: "absent" }, () => ({ kind: `${recordType}_absence`, recordId, record: {} }))
    .with({ status: "deleted" }, () => ({ kind: `${recordType}_deletion`, recordId, record: {} }))
    .with({ status: "value" }, ({ value }) => ({
      kind: recordType,
      recordId,
      record: kind.toRecord(value, recordId),
    }))
    .exhaustive();
};
