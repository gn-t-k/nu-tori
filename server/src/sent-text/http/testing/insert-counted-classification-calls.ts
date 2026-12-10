import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { generateRecordId } from "../../../domain/record-id";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const insertCountedClassificationCalls = (
  accountId: string,
  calledAt: number,
  count: number,
) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
    for (let index = 0; index < count; index += 1) {
      const sentTextId = generateRecordId();
      state.storage.sql.exec(
        "INSERT INTO sent_texts (id, body, sent_at, sent_time_zone) VALUES (?, ?, ?, ?)",
        sentTextId,
        "回数を満たすための文章",
        0,
        "Asia/Tokyo",
      );
      state.storage.sql.exec(
        "INSERT INTO sent_text_classifications (sent_text_id, classified_at, result) VALUES (?, ?, ?)",
        sentTextId,
        0,
        "conversation",
      );
      state.storage.sql.exec(
        "INSERT INTO sent_text_classification_calls (id, sent_text_id, called_at) VALUES (?, ?, ?)",
        generateRecordId(),
        sentTextId,
        calledAt,
      );
    }
  });
