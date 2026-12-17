import { type RecordId, recordIdSchema } from "../../src/domain/record-id";

export const evalMealId = (n: number): RecordId =>
  recordIdSchema.parse(`7d1c2a4e-3b5f-4c8a-9e6d-${n.toString().padStart(12, "0")}`);
