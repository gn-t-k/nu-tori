import type { RecordId } from "../record-id";
import type { SyncClientState } from "../sync-client-state";
import type { SyncPushSource } from "../sync-push-source";
import type { SyncWriteOutcome } from "../sync-write-outcome";
import type { RecordChangeTarget } from "./record-change-target";
import type { WriteKind } from "./write-kind";

export type LedgerStore<TRecordType extends string> = {
  transaction: <T>(run: () => T) => T;
  findLatestDeviceRequestReceivedAt: () => Date | undefined;
  countWriteReceiptsAfter: (receivedAfter: Date) => number;
  insertPushRequestLog: (log: {
    id: string;
    receivedAt: Date;
    source: SyncPushSource;
    isFinalBatch: boolean;
  }) => void;
  insertPullRequestLog: (log: {
    id: string;
    receivedAt: Date;
    clientState: SyncClientState;
    afterSequence: number;
  }) => void;
  findWriteReceipt: (
    writeId: string,
  ) => { outcome: SyncWriteOutcome; recordType: TRecordType; recordId: RecordId } | undefined;
  insertWriteReceipt: (receipt: {
    writeId: string;
    requestLogId: string;
    positionInRequest: number;
    kind: WriteKind;
    recordType: TRecordType;
    recordId: RecordId;
    outcome: SyncWriteOutcome;
  }) => void;
  findCreatingRequest: (created: RecordChangeTarget<TRecordType>) => {
    requestLogId: string;
    nextPosition: number;
  };
  isCreatedByPlugin: (target: RecordChangeTarget<TRecordType>) => boolean;
  insertRecordChange: (change: {
    recordType: TRecordType;
    recordId: RecordId;
    writeId: string | undefined;
  }) => void;
  findLatestChangePerRecord: (
    afterSequence: number,
    limit: number,
  ) => { sequence: number; recordType: TRecordType; recordId: RecordId }[];
  findNewestChangePerRecordOfTypes: (
    recordTypes: readonly TRecordType[],
    beforeSequence: number | undefined,
    limit: number,
  ) => { sequence: number; recordType: TRecordType; recordId: RecordId }[];
  findNewestSequence: () => number;
  findLatestReceivedAtOfChangesBefore: (sequence: number) => Date | undefined;
};
