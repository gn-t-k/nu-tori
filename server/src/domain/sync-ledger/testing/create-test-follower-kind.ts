import type { CurrentRecord } from "../current-record";
import type { RecordKind } from "../record-kind";
import { testFollowerRecordId } from "./test-follower-record-id";

export const createTestFollowerKind = (
  operations: string[],
): RecordKind<"test_follower", never, number, never, "test_record"> => {
  let appliedCount = 0;
  return {
    name: "test_follower",
    writes: undefined,
    follows: {
      sources: ["test_record"],
      afterSourceApplied: () => {
        operations.push("follower");
        appliedCount += 1;
        return [testFollowerRecordId];
      },
    },
    whenGone: "never",
    readCurrent: (recordId): CurrentRecord<number> =>
      recordId === testFollowerRecordId && appliedCount > 0
        ? { status: "value", value: appliedCount }
        : { status: "absent" },
  };
};
