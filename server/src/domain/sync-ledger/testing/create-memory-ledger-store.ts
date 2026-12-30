import type { RecordId } from "../../record-id";
import type { SyncWriteOutcome } from "../../sync-write-outcome";
import type { LedgerStore } from "../ledger-store";
import type { WriteKind } from "../write-kind";

export const createMemoryLedgerStore = <TRecordType extends string>(
  operations: string[],
): LedgerStore<TRecordType> => {
  const requestReceivedAts: Date[] = [];
  const deviceRequestReceivedAts: Date[] = [];
  const pluginRequestLogIds = new Set<string>();
  const receipts = new Map<
    string,
    {
      outcome: SyncWriteOutcome;
      recordType: TRecordType;
      recordId: RecordId;
      kind: WriteKind;
      requestLogId: string;
      positionInRequest: number;
    }
  >();
  const receiptReceivedAts: Date[] = [];
  const changes: { sequence: number; recordType: TRecordType; recordId: RecordId }[] = [];
  const writtenChanges: { sequence: number; receivedAt: Date }[] = [];
  return {
    transaction: (run) => run(),
    findLatestDeviceRequestReceivedAt: () => deviceRequestReceivedAts.at(-1),
    countWriteReceiptsAfter: (receivedAfter) =>
      receiptReceivedAts.filter((receivedAt) => receivedAt > receivedAfter).length,
    insertPushRequestLog: ({ id, receivedAt, source }) => {
      operations.push("request_log");
      requestReceivedAts.push(receivedAt);
      if (source.type === "device") {
        deviceRequestReceivedAts.push(receivedAt);
      } else {
        pluginRequestLogIds.add(id);
      }
    },
    insertPullRequestLog: ({ receivedAt }) => {
      operations.push("request_log");
      requestReceivedAts.push(receivedAt);
      deviceRequestReceivedAts.push(receivedAt);
    },
    findWriteReceipt: (writeId) => receipts.get(writeId),
    insertWriteReceipt: ({ writeId, ...receipt }) => {
      operations.push("receipt");
      receipts.set(writeId, receipt);
      const receivedAt = requestReceivedAts.at(-1);
      if (receivedAt === undefined) {
        throw new Error("要求の控えより先に、書き込みの控えを書いた");
      }
      receiptReceivedAts.push(receivedAt);
    },
    findCreatingRequest: ({ recordType, recordId }) => {
      const all = [...receipts.values()];
      const creating = all.find(
        (receipt) =>
          receipt.recordType === recordType &&
          receipt.recordId === recordId &&
          receipt.kind === "create" &&
          receipt.outcome.result === "applied",
      );
      if (creating === undefined) {
        throw new Error("記録を作った書き込みの控えが無い");
      }
      const { requestLogId } = creating;
      const positions = all
        .filter((receipt) => receipt.requestLogId === requestLogId)
        .map(({ positionInRequest }) => positionInRequest);
      return { requestLogId, nextPosition: Math.max(...positions) + 1 };
    },
    isCreatedByPlugin: ({ recordType, recordId }) =>
      [...receipts.values()].some(
        (receipt) =>
          receipt.recordType === recordType &&
          receipt.recordId === recordId &&
          receipt.kind === "create" &&
          receipt.outcome.result === "applied" &&
          pluginRequestLogIds.has(receipt.requestLogId),
      ),
    insertRecordChange: ({ recordType, recordId, writeId }) => {
      operations.push(writeId === undefined ? "added_change" : "change");
      changes.push({ sequence: changes.length + 1, recordType, recordId });
      const receivedAt = requestReceivedAts.at(-1);
      if (writeId !== undefined && receivedAt !== undefined) {
        writtenChanges.push({ sequence: changes.length, receivedAt });
      }
    },
    findLatestChangePerRecord: (afterSequence, limit) => {
      const latest = new Map<string, (typeof changes)[number]>();
      for (const change of changes.filter(({ sequence }) => sequence > afterSequence)) {
        latest.set(`${change.recordType}:${change.recordId}`, change);
      }
      return [...latest.values()].toSorted((a, b) => a.sequence - b.sequence).slice(0, limit);
    },
    findNewestChangePerRecordOfTypes: (recordTypes, beforeSequence = Infinity, limit) => {
      const latest = new Map<string, (typeof changes)[number]>();
      for (const change of changes.filter(({ recordType }) => recordTypes.includes(recordType))) {
        latest.set(`${change.recordType}:${change.recordId}`, change);
      }
      return [...latest.values()]
        .filter(({ sequence }) => sequence < beforeSequence)
        .toSorted((a, b) => b.sequence - a.sequence)
        .slice(0, limit);
    },
    findNewestSequence: () => changes.length,
    findLatestReceivedAtOfChangesBefore: (before) =>
      writtenChanges
        .filter(({ sequence }) => sequence < before)
        .map(({ receivedAt }) => receivedAt)
        .toSorted((a, b) => a.getTime() - b.getTime())
        .at(-1),
  };
};
