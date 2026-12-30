import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { generateRecordId } from "../../../domain/record-id";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";
import { insertRequestLog } from "./insert-request-log";

export const insertWriteReceipts = async (
  accountId: string,
  seeded: { count: number; receivedAt: number },
) => {
  const requestLogId = generateRecordId();
  await insertRequestLog(accountId, seeded.receivedAt, requestLogId);
  await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
    state.storage.sql.exec(
      "INSERT INTO sync_push_logs (sync_request_log_id, is_final_batch) VALUES (?, 1)",
      requestLogId,
    );
    state.storage.sql.exec(
      `WITH RECURSIVE positions (position) AS (
         SELECT 1 UNION ALL SELECT position + 1 FROM positions WHERE position < ?
       )
       INSERT INTO sync_write_receipts
         (id, sync_request_log_id, position_in_request, kind, record_type, record_id, result)
       SELECT 'seeded-' || position, ?, position, 'create', 'weight_record', 'record-' || position, 'applied'
       FROM positions`,
      seeded.count,
      requestLogId,
    );
  });
};
