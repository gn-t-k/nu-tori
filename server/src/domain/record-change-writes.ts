import type { EstimationWrites } from "../estimation/domain/estimation-writes";
import type { ReplyWrites } from "../reply/domain/reply-writes";
import type { RecordType } from "./record-type";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";

export type RecordChangeWrites = {
  addChange: (change: RecordChangeTarget<RecordType>) => void;
  estimation: EstimationWrites;
  reply: ReplyWrites;
};
