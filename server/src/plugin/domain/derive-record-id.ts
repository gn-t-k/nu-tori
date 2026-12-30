import { computeSha256Hex } from "../../domain/compute-sha256-hex";
import { type RecordId, recordIdSchema } from "../../domain/record-id";

type SeedPart = string | number | null | readonly SeedPart[];

// 同じ種からは同じ ID（UUID v8）が出るので、やり直した要求が前と同じ記録と書き込みを指す
export const deriveRecordId = async (...seed: readonly SeedPart[]): Promise<RecordId> => {
  const hex = await computeSha256Hex(JSON.stringify(seed));
  return recordIdSchema.parse(
    [
      hex.slice(0, 8),
      hex.slice(8, 12),
      `8${hex.slice(13, 16)}`,
      `8${hex.slice(17, 20)}`,
      hex.slice(20, 32),
    ].join("-"),
  );
};
