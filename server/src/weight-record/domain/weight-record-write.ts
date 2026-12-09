import type { RecordId } from "../../domain/record-id";
import type { WeightRecord } from "./weight-record";

export type WeightRecordWrite = { id: RecordId } & (
  | { type: "create_weight_record"; weightRecord: Omit<WeightRecord, "version"> }
  | { type: "update_weight_record"; weightRecord: Omit<WeightRecord, "imported"> }
  | { type: "source_deleted_weight_record"; weightRecordId: RecordId }
);

export const weightRecordWriteTypes: readonly string[] = Object.keys({
  create_weight_record: true,
  update_weight_record: true,
  source_deleted_weight_record: true,
} satisfies Record<WeightRecordWrite["type"], true>);
