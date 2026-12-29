import { R } from "@praha/byethrow";
import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId } from "../../domain/record-id";
import { regularSubscriptionAccount } from "../testing/regular-subscription-account";
import { usualDishesRecordId } from "../../usual-dishes/domain/usual-dishes-record-id";
import { usualMealTimesRecordId } from "../../usual-meal-times/domain/usual-meal-times-record-id";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import { createRecordChangeWriter } from "./index";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { createRecordKindStores } from "../create-record-kind-stores";
import { durableObjectTables } from "../durable-object-tables";
import { durableObjectFactory } from "../testing/durable-object-factory";

type Seed = (factory: ReturnType<typeof durableObjectFactory>) => Promise<void>;
type Run = (
  writes: Parameters<Parameters<RecordChangeWriter>[0]>[0],
  stores: RecordKindStores,
) => unknown;

type Written = {
  returned: unknown;
  error: string | undefined;
  changes: unknown[];
  rows: Record<string, unknown[]>;
};

const writeInAccount = (seed: Seed, run: Run): Promise<Written> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
    await seed(durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables })));
    let returned: unknown;
    let error: string | undefined;
    try {
      returned = createRecordChangeWriter(state.storage)((writes) =>
        run(writes, createRecordKindStores(state.storage, regularSubscriptionAccount)),
      );
    } catch (thrown) {
      error = thrown instanceof Error ? thrown.message : String(thrown);
    }
    const read = (query: string) => state.storage.sql.exec(query).toArray();
    return {
      returned,
      error,
      changes: read("SELECT record_type, record_id FROM record_changes ORDER BY sequence"),
      rows: {
        changesOfReceipts: read("SELECT record_change_sequence FROM sync_write_record_changes"),
        schedules: read("SELECT id FROM estimation_schedules"),
        receipts: read("SELECT record_type, kind FROM sync_write_receipts ORDER BY id"),
        eatenAtCorrections: read("SELECT * FROM meal_eaten_at_corrections"),
        requests: read("SELECT id FROM reply_requests"),
      },
    };
  });

const mealId = generateRecordId();
const dishId = generateRecordId();
const sentTextId = generateRecordId();
const requestId = generateRecordId();
const scheduledAt = new Date("2026-01-01T00:00:00Z");

describe("記録の変化を書く入口", () => {
  describe("変えた記録を足すとき", () => {
    let written: Written;
    beforeEach(async () => {
      written = await writeInAccount(
        async () => {},
        ({ addChange }) => {
          addChange({ recordType: "meal", recordId: mealId });
          addChange({ recordType: "dish", recordId: dishId });
          return "run の戻り値";
        },
      );
    });

    test("足した順に変更の並びに載り、最後にいつもの料理といつもの食事の時刻の変更が1つずつ載ること", () => {
      expect(written.changes).toEqual([
        { record_type: "meal", record_id: mealId },
        { record_type: "dish", record_id: dishId },
        { record_type: "usual_dishes", record_id: usualDishesRecordId },
        { record_type: "usual_meal_times", record_id: usualMealTimesRecordId },
      ]);
    });

    test("変更を控えと結ばないこと", () => {
      expect(written.rows["changesOfReceipts"]).toEqual([]);
    });

    test("run の戻り値を返すこと", () => {
      expect(written.returned).toBe("run の戻り値");
    });
  });

  describe("推定の出来事を書くとき", () => {
    let written: Written;
    beforeEach(async () => {
      written = await writeInAccount(
        async (factory) => {
          await factory.meals.create({ id: mealId });
        },
        ({ addChange, estimation }) => {
          estimation.scheduleMeal({
            id: "schedule-1",
            mealId,
            dueAt: scheduledAt,
            countedOn: "2026-01-01",
          });
          addChange({ recordType: "meal", recordId: mealId });
        },
      );
    });

    test("出来事が書かれること", () => {
      expect(written.rows["schedules"]).toEqual([{ id: "schedule-1" }]);
    });

    test("変わった推定の状態の変更が run が足した変更のあとに載り、最後にいつもの料理といつもの食事の時刻の変更が載ること", () => {
      expect(written.changes).toEqual([
        { record_type: "meal", record_id: mealId },
        { record_type: "meal_estimation_status", record_id: mealId },
        { record_type: "usual_dishes", record_id: usualDishesRecordId },
        { record_type: "usual_meal_times", record_id: usualMealTimesRecordId },
      ]);
    });
  });

  describe("返事の流れの出来事を書くとき", () => {
    let written: Written;
    beforeEach(async () => {
      written = await writeInAccount(
        async (factory) => {
          await factory.sentTexts.create({ id: sentTextId });
          await factory.sentTextClassifications.create({ sentTextId });
        },
        ({ reply }) => {
          reply.request({
            id: requestId,
            sentTextId,
            countedOn: "2026-01-01",
            trigger: { type: "classification" },
          });
        },
      );
    });

    test("出来事が書かれること", () => {
      expect(written.rows["requests"]).toEqual([{ id: requestId }]);
    });

    test("変わった送った文章の状態の変更が載ること", () => {
      expect(written.changes).toEqual([{ record_type: "sent_text_status", record_id: sentTextId }]);
    });
  });

  describe("続けて当てる書き込みの2つ目が断られたとき", () => {
    let written: Written;
    beforeEach(async () => {
      written = await writeInAccount(
        async (factory) => {
          await factory.meals.create({ id: mealId });
          await factory.syncWriteReceipts.create({ recordType: "sent_text", recordId: sentTextId });
        },
        ({ addChange, appendSyncWrites }, stores) => {
          const appended = appendSyncWrites(
            stores,
            { receivedAt: scheduledAt, timeZone: "Asia/Tokyo" },
            { recordType: "sent_text", recordId: sentTextId },
            [
              { id: generateRecordId(), type: "update_meal", mealId, eatenAt: scheduledAt },
              {
                id: generateRecordId(),
                type: "update_dish",
                dishId,
                name: "x",
                quantity: undefined,
              },
            ],
          );
          addChange({ recordType: "sent_text_status", recordId: sentTextId });
          return R.isFailure(appended) ? appended.error.message : undefined;
        },
      );
    });

    test("失敗を返し、続けて当てた分だけが巻き戻ること", () => {
      expect(written.returned).toBe("要求に続けて当てる書き込みを、帳簿が受け付けなかった");
      expect(written.changes).toEqual([{ record_type: "sent_text_status", record_id: sentTextId }]);
      expect(written.rows["receipts"]).toEqual([{ record_type: "sent_text", kind: "create" }]);
      expect(written.rows["eatenAtCorrections"]).toEqual([]);
    });
  });

  describe("書いたあとに run が失敗したとき", () => {
    let written: Written;
    beforeEach(async () => {
      written = await writeInAccount(
        async (factory) => {
          await factory.meals.create({ id: mealId });
        },
        ({ addChange, estimation }) => {
          addChange({ recordType: "meal", recordId: mealId });
          estimation.scheduleMeal({
            id: "schedule-1",
            mealId,
            dueAt: scheduledAt,
            countedOn: "2026-01-01",
          });
          throw new Error("書いたあとの失敗");
        },
      );
    });

    test("失敗を投げること", () => {
      expect(written.error).toBe("書いたあとの失敗");
    });

    test("変更も出来事も残らないこと（1つのトランザクションで書く）", () => {
      expect({ changes: written.changes, schedules: written.rows["schedules"] }).toEqual({
        changes: [],
        schedules: [],
      });
    });
  });
});
