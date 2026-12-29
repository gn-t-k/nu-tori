import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { createRecordKinds } from "../domain/create-record-kinds";
import { generateRecordId, recordIdSchema } from "../domain/record-id";
import { recordTypes } from "../domain/record-types";
import { createRecordChangeWriter } from "./create-record-change-writer";
import { createRecordKindStores } from "./create-record-kind-stores";
import { regularSubscriptionAccount } from "./testing/regular-subscription-account";

const nilRecordId = recordIdSchema.parse("00000000-0000-0000-0000-000000000000");

const usualDishes = { record_type: "usual_dishes", record_id: nilRecordId };
const usualMealTimes = { record_type: "usual_meal_times", record_id: nilRecordId };

const inAccount = <T>(run: (storage: DurableObjectStorage) => T): Promise<T> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), (_, state) => run(state.storage));

const changesAddedWith = (
  storage: DurableObjectStorage,
  recordType: (typeof recordTypes)[number],
) => {
  const lastSequence = storage.sql
    .exec("SELECT coalesce(max(sequence), 0) AS sequence FROM record_changes")
    .one()["sequence"];
  createRecordChangeWriter(storage)(({ addChange }) => {
    addChange({ recordType, recordId: generateRecordId() });
  });
  return storage.sql
    .exec<{ record_type: string; record_id: string }>(
      "SELECT record_type, record_id FROM record_changes WHERE sequence > ? ORDER BY sequence",
      lastSequence,
    )
    .toArray()
    .slice(1);
};

describe("ほかの記録から計算する種類の変更", () => {
  test("端末の書き込みの外で記録が変わったとき、その種類を元にする種類の変更だけが、この順で載ること", async () => {
    const added = await inAccount((storage) =>
      recordTypes.map((recordType) => [recordType, changesAddedWith(storage, recordType)] as const),
    );

    expect(Object.fromEntries(added.filter(([, changes]) => changes.length > 0))).toEqual({
      dish: [usualDishes],
      dish_estimation_status: [usualDishes],
      ingredient: [usualDishes],
      meal: [usualDishes, usualMealTimes],
      meal_estimation_status: [usualDishes],
      sent_text: [usualDishes],
    });
  });

  test("端末の書き込みを当てたあとに走る種類と、その元の種類が、登録簿の順でこのとおりであること", async () => {
    const followers = await inAccount((storage) =>
      createRecordKinds(createRecordKindStores(storage, regularSubscriptionAccount), {
        receivedAt: new Date("2026-01-01T00:00:00Z"),
        timeZone: "Asia/Tokyo",
      }).flatMap(({ name, follows }) =>
        follows === undefined ? [] : [[name, new Set<string>(follows.sources)]],
      ),
    );

    expect(followers).toEqual([
      [
        "usual_dishes",
        new Set([
          "ai_utterance",
          "dish",
          "dish_estimation_status",
          "ingredient",
          "meal",
          "meal_estimation_status",
          "sent_text",
        ]),
      ],
      ["usual_meal_times", new Set(["meal", "missing_meal_question", "sent_text"])],
      ["usual_weighing_time", new Set(["weight_record"])],
      ["weight_trend", new Set(["weight_record"])],
    ]);
  });
});
