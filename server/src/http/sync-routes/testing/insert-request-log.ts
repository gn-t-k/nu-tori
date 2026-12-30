import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const insertRequestLog = (accountId: string, receivedAt: number, id: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, { storage: { sql } }) => {
    sql.exec("INSERT INTO sync_request_logs (id, received_at) VALUES (?, ?)", id, receivedAt);
    sql.exec(
      `INSERT INTO sync_device_request_logs
         (sync_request_log_id, device_id, app_version, os_version,
          pending_write_count, oldest_pending_write_age_seconds, pending_photo_count)
       VALUES (?, 'device-1', '1.0.0', '26.0', 0, NULL, 0)`,
      id,
    );
  });
