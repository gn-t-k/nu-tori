import type { RecordChangeWrites } from "./record-change-writes";

export type RecordChangeWriter = <T>(run: (writes: RecordChangeWrites) => T) => T;
