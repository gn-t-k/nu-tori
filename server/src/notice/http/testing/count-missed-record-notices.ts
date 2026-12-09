import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const countMissedRecordNotices = (accountId: string, noticeId: string): Promise<number> =>
  runInDurableObject(
    getAccountDurableObject(env, accountId),
    (_, state) =>
      state.storage.sql
        .exec<{ total: number }>(
          "SELECT count(*) AS total FROM missed_record_notices WHERE notice_id = ?",
          noticeId,
        )
        .one().total,
  );
