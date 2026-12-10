import type { Write } from "./device-client";
import { generateRecordId } from "../src/domain/record-id";

export const createWeightWrite = (measuredAt: number, timeZone: string): Write => ({
  id: generateRecordId(),
  type: "create_weight_record",
  weightRecord: {
    id: generateRecordId(),
    weightKg: 60.5,
    measuredAt,
    timeZone,
  },
});
