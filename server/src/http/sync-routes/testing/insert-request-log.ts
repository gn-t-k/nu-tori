import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const insertRequestLog = (accountId: string, receivedAt: number, id: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
    state.storage.sql.exec(
      `INSERT INTO sync_request_logs
         (id, device_id, received_at, time_zone, app_version, os_version,
          pending_write_count, oldest_pending_write_age_seconds, pending_photo_count)
       VALUES (?, 'device-1', ?, 'Asia/Tokyo', '1.0.0', '26.0', 0, NULL, 0)`,
      id,
      receivedAt,
    ),
  );
