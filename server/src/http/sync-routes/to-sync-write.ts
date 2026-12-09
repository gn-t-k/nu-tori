import type { z } from "@hono/zod-openapi";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "./http-record-kind";
import { httpRecordKinds } from "./http-record-kinds";
import type { syncWriteSchema } from "./sync-write-schema";

export const toSyncWrite = (write: z.infer<typeof syncWriteSchema>): SyncWrite => {
  const kinds: readonly HttpRecordKind[] = Object.values(httpRecordKinds);
  const writes = kinds
    .map((kind) => kind.writes)
    .find((candidate) =>
      candidate?.schemas.some((schema) => schema.shape.type.value === write.type),
    );
  if (writes === undefined) {
    throw new Error(`受け口の登録簿に無い書き込み: ${write.type}`);
  }
  return writes.toWrite(write);
};
