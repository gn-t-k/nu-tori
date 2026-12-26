import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { getAccountDurableObject } from "../../../durable-object/get-account-durable-object";

export const insertMealFeedback = (
  accountId: string,
  mealId: string,
  { body, asksSetting = false }: { body: string; asksSetting?: boolean },
) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
    const now = Date.now();
    const { sql } = state.storage;
    sql.exec(
      "INSERT INTO meal_feedback_decisions (meal_id, decided_at) VALUES (?, ?)",
      mealId,
      now,
    );
    sql.exec(
      "INSERT INTO meal_feedback_topics (meal_id, topic) VALUES (?, 'energy_breakdown')",
      mealId,
    );
    sql.exec(
      "INSERT INTO meal_feedbacks (meal_id, body, written_at) VALUES (?, ?, ?)",
      mealId,
      body,
      now,
    );
    if (asksSetting) {
      sql.exec(
        "INSERT INTO meal_feedback_setting_questions (meal_id, asked_at) VALUES (?, ?)",
        mealId,
        now,
      );
    }
    sql.exec(
      "INSERT INTO record_changes (record_type, record_id) VALUES ('meal_feedback', ?)",
      mealId,
    );
  });
