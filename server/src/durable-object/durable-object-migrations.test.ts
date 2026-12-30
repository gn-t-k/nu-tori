import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { recordIdSchema } from "../domain/record-id";
import { createDishStore } from "../dish/durable-object/create-dish-store";
import { createIngredientStore } from "../ingredient/durable-object/create-ingredient-store";
import { createWeightRecordStore } from "../weight-record/durable-object/create-weight-record-store";
import { usualMealTimesRecordId } from "../usual-meal-times/domain/usual-meal-times-record-id";
import { applyDurableObjectMigrations } from "./apply-durable-object-migrations";
import { durableObjectMigrations } from "./durable-object-migrations";

type Sql = DurableObjectStorage["sql"];

const dish1 = recordIdSchema.parse("d1000000-0000-4000-8000-000000000000");
const meal1 = recordIdSchema.parse("a1000000-0000-4000-8000-000000000000");

const migrateFromVersion6 = async (seed: (sql: Sql) => void) => {
  const account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
  return runInDurableObject(account, async (_, state) => {
    await state.storage.deleteAll();
    applyDurableObjectMigrations(
      state.storage,
      durableObjectMigrations.filter(({ version }) => version <= 6),
    );
    seed(state.storage.sql);
    applyDurableObjectMigrations(state.storage, durableObjectMigrations);
    return state.storage.sql
      .exec("SELECT record_id FROM record_changes WHERE record_type = 'usual_meal_times'")
      .toArray();
  });
};

const readRequestLogs = (sql: Sql) =>
  sql
    .exec(
      `SELECT id, received_at, device_id, time_zone, app_version, os_version,
              pending_write_count, oldest_pending_write_age_seconds, pending_photo_count
       FROM sync_request_logs ORDER BY id`,
    )
    .toArray();

const migrateFromVersion29 = async <T>(
  read: (storage: DurableObjectStorage, before: ReturnType<typeof readRequestLogs>) => T,
) =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, { storage }) => {
    await storage.deleteAll();
    applyDurableObjectMigrations(
      storage,
      durableObjectMigrations.filter(({ version }) => version <= 29),
    );
    storage.sql.exec(
      `INSERT INTO sync_request_logs
         (id, device_id, received_at, time_zone, app_version, os_version,
          pending_write_count, oldest_pending_write_age_seconds, pending_photo_count)
       VALUES ('request-1', 'device-1', 1000, 'Asia/Tokyo', '1.2.3', '26.1', 7, 3600, 2),
              ('request-2', 'device-2', 2000, 'Mars/Olympus', '1.3.0', '26.2', 0, NULL, 0)`,
    );
    storage.sql.exec(
      "INSERT INTO sync_push_logs (sync_request_log_id, is_final_batch) VALUES ('request-1', 1)",
    );
    storage.sql.exec(
      "INSERT INTO sync_pull_logs (sync_request_log_id, after_change_sequence) VALUES ('request-2', 0)",
    );
    return read(storage, readRequestLogs(storage.sql));
  });

describe("Durable Object の移行の版 30 と 31（要求の控えの、端末だけの欄とタイムゾーンを分ける）", () => {
  test("どの要求の値も、移す前と同じに読めること", async () => {
    const { before, after, brokenReferences } = await migrateFromVersion29((storage, logs) => {
      applyDurableObjectMigrations(storage, durableObjectMigrations);
      return {
        before: logs,
        after: storage.sql
          .exec(
            `SELECT log.id, log.received_at, device.device_id, zone.time_zone, device.app_version,
                    device.os_version, device.pending_write_count,
                    device.oldest_pending_write_age_seconds, device.pending_photo_count
             FROM sync_request_logs AS log
             JOIN sync_device_request_logs AS device ON device.sync_request_log_id = log.id
             JOIN sync_request_time_zones AS zone ON zone.sync_request_log_id = log.id
             ORDER BY log.id`,
          )
          .toArray(),
        brokenReferences: storage.sql.exec("PRAGMA foreign_key_check").toArray(),
      };
    });
    expect(before).toHaveLength(2);
    expect(after).toEqual(before);
    expect(brokenReferences).toEqual([]);
  });

  test("版 30 のあとに、その前の版のコードが書いた要求の値も残ること", async () => {
    const rows = await migrateFromVersion29((storage) => {
      applyDurableObjectMigrations(
        storage,
        durableObjectMigrations.filter(({ version }) => version <= 30),
      );
      storage.sql.exec(
        `INSERT INTO sync_request_logs
           (id, device_id, received_at, time_zone, app_version, os_version,
            pending_write_count, oldest_pending_write_age_seconds, pending_photo_count)
         VALUES ('request-3', 'device-3', 3000, 'Asia/Seoul', '1.4.0', '26.3', 1, 60, 0)`,
      );
      applyDurableObjectMigrations(storage, durableObjectMigrations);
      return storage.sql
        .exec(
          `SELECT device.sync_request_log_id, device.app_version, zone.time_zone
           FROM sync_device_request_logs AS device
           JOIN sync_request_time_zones AS zone USING (sync_request_log_id)
           ORDER BY 1`,
        )
        .toArray();
    });
    expect(rows).toEqual([
      { sync_request_log_id: "request-1", app_version: "1.2.3", time_zone: "Asia/Tokyo" },
      { sync_request_log_id: "request-2", app_version: "1.3.0", time_zone: "Mars/Olympus" },
      { sync_request_log_id: "request-3", app_version: "1.4.0", time_zone: "Asia/Seoul" },
    ]);
  });

  test("途中で失敗すると、移す前の行がそのまま残り、次に当て直せること", async () => {
    const { before, afterFailure, remaining } = await migrateFromVersion29((storage, logs) => {
      expect(() =>
        applyDurableObjectMigrations(
          storage,
          durableObjectMigrations.map(({ version, sql }) => ({
            version,
            sql: version === 31 ? `${sql}; SELECT * FROM no_such_table;` : sql,
          })),
        ),
      ).toThrow("no_such_table");
      const logsAfterFailure = readRequestLogs(storage.sql);
      applyDurableObjectMigrations(storage, durableObjectMigrations);
      return {
        before: logs,
        afterFailure: logsAfterFailure,
        remaining: storage.sql.exec("SELECT * FROM sync_device_request_logs").toArray().length,
      };
    });
    expect(afterFailure).toEqual(before);
    expect(remaining).toBe(2);
  });
});

describe("Durable Object の移行の版 26（いつもの食事の時刻の変更を足す）", () => {
  test("食事のあるアカウントに、取り直しで届く変更が1つできること", async () => {
    expect(await migrateFromVersion6(seedVersion6Rows)).toEqual([
      { record_id: usualMealTimesRecordId },
    ]);
  });

  test("食事の無いアカウントには足さないこと", async () => {
    expect(await migrateFromVersion6(() => undefined)).toEqual([]);
  });
});

describe("Durable Object の移行の版 7（料理と材料の表の作り直し）", () => {
  describe("版 6 までの形の食事・推定・料理・材料・削除の印があるとき", () => {
    let account: DurableObjectStub;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 6),
        );
        seedVersion6Rows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 7),
        );
      });
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });

    test("料理が残ること", async () => {
      const dishes = await runInAccount(account, (sql) =>
        sql.exec("SELECT id, meal_id, name, position_in_meal FROM dishes ORDER BY id").toArray(),
      );
      expect(dishes).toEqual([
        { id: dish1, meal_id: meal1, name: "カレー", position_in_meal: 0 },
        { id: "dish-2", meal_id: meal1, name: "サラダ", position_in_meal: 1 },
        { id: "dish-3", meal_id: "meal-2", name: "ご飯", position_in_meal: 0 },
      ]);
    });

    test("推定できたが2つある食事では、あとの推定が当てた推定になること", async () => {
      const applications = await runInAccount(account, (sql) =>
        sql
          .exec("SELECT dish_id, estimation_id FROM dish_estimation_applications ORDER BY dish_id")
          .toArray(),
      );
      expect(applications).toEqual([
        { dish_id: dish1, estimation_id: "estimation-1b" },
        { dish_id: "dish-2", estimation_id: "estimation-1b" },
        { dish_id: "dish-3", estimation_id: "estimation-2b" },
      ]);
    });

    test("推定の量が、前の料理の量と単位であること", async () => {
      const quantities = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT dish_id, estimation_id, quantity, unit FROM dish_estimated_quantities ORDER BY dish_id",
          )
          .toArray(),
      );
      expect(quantities).toEqual([
        { dish_id: dish1, estimation_id: "estimation-1b", quantity: 1.5, unit: "plate" },
        { dish_id: "dish-2", estimation_id: "estimation-1b", quantity: 1, unit: "bowl" },
        { dish_id: "dish-3", estimation_id: "estimation-2b", quantity: 150, unit: "g" },
      ]);
    });

    test("材料が残り、estimation_id が料理の当てた推定であること", async () => {
      const ingredients = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT id, dish_id, estimation_id, name, quantity, unit, edible_grams_per_unit, position_in_dish FROM ingredients ORDER BY id",
          )
          .toArray(),
      );
      expect(ingredients).toEqual([
        {
          id: "ingredient-1",
          dish_id: dish1,
          estimation_id: "estimation-1b",
          name: "米",
          quantity: 200,
          unit: "g",
          edible_grams_per_unit: 1,
          position_in_dish: 0,
        },
        {
          id: "ingredient-2",
          dish_id: dish1,
          estimation_id: "estimation-1b",
          name: "カレールー",
          quantity: 1,
          unit: "皿分",
          edible_grams_per_unit: 180,
          position_in_dish: 1,
        },
        {
          id: "ingredient-3",
          dish_id: "dish-2",
          estimation_id: "estimation-1b",
          name: "レタス",
          quantity: 50,
          unit: "g",
          edible_grams_per_unit: 1,
          position_in_dish: 0,
        },
        {
          id: "ingredient-4",
          dish_id: "dish-3",
          estimation_id: "estimation-2b",
          name: "米",
          quantity: 150,
          unit: "g",
          edible_grams_per_unit: 1,
          position_in_dish: 0,
        },
      ]);
    });

    test("材料の栄養の値と出どころのサブセットが残ること", async () => {
      const rows = await runInAccount(account, (sql) => ({
        foodComposition: sql
          .exec("SELECT ingredient_id, food_number FROM food_composition_ingredients")
          .toArray(),
        nutritionLabel: sql
          .exec("SELECT ingredient_id, label_basis_grams FROM nutrition_label_ingredients")
          .toArray(),
        nutrients: sql
          .exec(
            "SELECT id, ingredient_id, nutrient, amount_per_basis FROM ingredient_nutrients ORDER BY id",
          )
          .toArray(),
      }));
      expect(rows).toEqual({
        foodComposition: [{ ingredient_id: "ingredient-1", food_number: "01088" }],
        nutritionLabel: [{ ingredient_id: "ingredient-2", label_basis_grams: 180 }],
        nutrients: [
          {
            id: "nutrient-1",
            ingredient_id: "ingredient-1",
            nutrient: "energy_kcal",
            amount_per_basis: 156,
          },
          {
            id: "nutrient-2",
            ingredient_id: "ingredient-2",
            nutrient: "energy_kcal",
            amount_per_basis: 120,
          },
        ],
      });
    });

    test("料理と材料の削除の印が、消した書き込みの控えつきで残ること", async () => {
      const deletions = await runInAccount(account, (sql) => ({
        dishes: sql.exec("SELECT dish_id, sync_write_receipt_id FROM dish_deletions").toArray(),
        ingredients: sql
          .exec("SELECT ingredient_id, sync_write_receipt_id FROM ingredient_deletions")
          .toArray(),
      }));
      expect(deletions).toEqual({
        dishes: [{ dish_id: "dish-gone", sync_write_receipt_id: "receipt-1" }],
        ingredients: [{ ingredient_id: "ingredient-gone", sync_write_receipt_id: "receipt-1" }],
      });
    });

    test("最新まで当てたあと、料理の版が 1 であること", async () => {
      const dish = await runInDurableObject(account, (_, state) => {
        applyDurableObjectMigrations(state.storage, durableObjectMigrations);
        return createDishStore(drizzle(state.storage)).find(dish1);
      });
      expect(dish).toEqual({
        id: dish1,
        mealId: meal1,
        name: "カレー",
        quantity: { value: 1.5, unit: "plate", source: "estimated" },
        positionInMeal: 0,
        version: 1,
      });
    });

    test("作り直した表と足した表の索引がそろっていること", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>(
            "SELECT name FROM sqlite_schema WHERE type = 'index' AND name IN ('dishes_meal_id', 'ingredients_application', 'ingredients_dish_id', 'ingredient_nutrients_nutrient', 'meal_eaten_at_corrections_eaten_at', 'dish_quantity_correction_ingredients_ingredient_id', 'dish_estimation_schedules_dish_id') ORDER BY name",
          )
          .toArray()
          .map(({ name }) => name),
      );
      expect(indexes).toEqual([
        "dish_estimation_schedules_dish_id",
        "dish_quantity_correction_ingredients_ingredient_id",
        "dishes_meal_id",
        "ingredient_nutrients_nutrient",
        "ingredients_application",
        "meal_eaten_at_corrections_eaten_at",
      ]);
    });

    test("写しの表と、控えとのつなぎの削除の印の表が残らないこと", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND (name LIKE 'migration\\_%' ESCAPE '\\' OR name LIKE 'sync\\_write\\_%\\_deletions' ESCAPE '\\')",
          )
          .toArray(),
      );
      expect(tables).toEqual([]);
    });

    test("移行のあとは、材料の残る料理を消せないこと", async () => {
      await expect(
        runInAccount(account, (sql) => {
          sql.exec("DELETE FROM dishes WHERE id = ?", dish1);
        }),
      ).rejects.toThrow(/FOREIGN KEY/);
    });

    test("移行のあとは、当てた推定に属さない材料を置けないこと", async () => {
      await expect(
        runInAccount(account, (sql) => {
          sql.exec(
            "INSERT INTO ingredients (id, dish_id, estimation_id, name, quantity, unit, edible_grams_per_unit, position_in_dish) VALUES ('ingredient-5', ?, 'estimation-1a', '米', 100, 'g', 1, 2)",
            dish1,
          );
        }),
      ).rejects.toThrow(/FOREIGN KEY/);
    });
  });
});

const runInAccount = <T>(account: DurableObjectStub, run: (sql: Sql) => T): Promise<T> =>
  runInDurableObject(account, (_, state) => run(state.storage.sql));

const seedVersion6Rows = (sql: Sql) => {
  for (const mealId of [meal1, "meal-2", "meal-3"]) {
    sql.exec(
      "INSERT INTO meals (id, eaten_at, eaten_at_utc_offset_seconds, sent_at, sent_time_zone, entry_method) VALUES (?, 0, 32400, 0, 'Asia/Tokyo', 'captured')",
      mealId,
    );
  }
  const estimations = [
    { id: "estimation-1a", mealId: meal1, startedAt: 1000, end: "estimated", endedAt: 2000 },
    { id: "estimation-1b", mealId: meal1, startedAt: 3000, end: "estimated", endedAt: 4000 },
    { id: "estimation-2a", mealId: "meal-2", startedAt: 1000, end: "abandoned", endedAt: 2000 },
    { id: "estimation-2b", mealId: "meal-2", startedAt: 3000, end: "estimated", endedAt: 4000 },
    { id: "estimation-3", mealId: "meal-3", startedAt: 1000, end: "no_dishes", endedAt: 2000 },
  ];
  for (const { id, mealId, startedAt, end, endedAt } of estimations) {
    const scheduleId = `schedule-of-${id}`;
    sql.exec(
      "INSERT INTO estimation_schedules (id, due_at, counted_on) VALUES (?, ?, '2026-01-01')",
      scheduleId,
      startedAt,
    );
    sql.exec(
      "INSERT INTO meal_estimation_schedules (estimation_schedule_id, meal_id) VALUES (?, ?)",
      scheduleId,
      mealId,
    );
    sql.exec(
      "INSERT INTO estimations (id, estimation_schedule_id, started_at) VALUES (?, ?, ?)",
      id,
      scheduleId,
      startedAt,
    );
    if (end === "abandoned") {
      sql.exec(
        "INSERT INTO estimation_abandonments (estimation_id, abandoned_at) VALUES (?, ?)",
        id,
        endedAt,
      );
    } else {
      sql.exec(
        "INSERT INTO estimation_completions (estimation_id, completed_at, result) VALUES (?, ?, ?)",
        id,
        endedAt,
        end,
      );
    }
  }
  const dishes = [
    { id: dish1, mealId: meal1, name: "カレー", quantity: 1.5, unit: "plate", position: 0 },
    { id: "dish-2", mealId: meal1, name: "サラダ", quantity: 1, unit: "bowl", position: 1 },
    { id: "dish-3", mealId: "meal-2", name: "ご飯", quantity: 150, unit: "g", position: 0 },
  ];
  for (const { id, mealId, name, quantity, unit, position } of dishes) {
    sql.exec(
      "INSERT INTO dishes (id, meal_id, name, quantity, unit, position_in_meal, version) VALUES (?, ?, ?, ?, ?, ?, 1)",
      id,
      mealId,
      name,
      quantity,
      unit,
      position,
    );
  }
  const ingredients = [
    {
      id: "ingredient-1",
      dishId: dish1,
      name: "米",
      quantity: 200,
      unit: "g",
      grams: 1,
      position: 0,
    },
    {
      id: "ingredient-2",
      dishId: dish1,
      name: "カレールー",
      quantity: 1,
      unit: "皿分",
      grams: 180,
      position: 1,
    },
    {
      id: "ingredient-3",
      dishId: "dish-2",
      name: "レタス",
      quantity: 50,
      unit: "g",
      grams: 1,
      position: 0,
    },
    {
      id: "ingredient-4",
      dishId: "dish-3",
      name: "米",
      quantity: 150,
      unit: "g",
      grams: 1,
      position: 0,
    },
  ];
  for (const { id, dishId, name, quantity, unit, grams, position } of ingredients) {
    sql.exec(
      "INSERT INTO ingredients (id, dish_id, name, quantity, unit, edible_grams_per_unit, position_in_dish) VALUES (?, ?, ?, ?, ?, ?, ?)",
      id,
      dishId,
      name,
      quantity,
      unit,
      grams,
      position,
    );
  }
  sql.exec(
    "INSERT INTO food_composition_ingredients (ingredient_id, food_number) VALUES ('ingredient-1', '01088')",
  );
  sql.exec(
    "INSERT INTO nutrition_label_ingredients (ingredient_id, label_basis_grams) VALUES ('ingredient-2', 180)",
  );
  sql.exec(
    "INSERT INTO ingredient_nutrients (id, ingredient_id, nutrient, amount_per_basis) VALUES ('nutrient-1', 'ingredient-1', 'energy_kcal', 156), ('nutrient-2', 'ingredient-2', 'energy_kcal', 120)",
  );
  sql.exec(
    "INSERT INTO sync_request_logs (id, device_id, received_at, time_zone, app_version, os_version, pending_write_count, pending_photo_count) VALUES ('request-1', 'device-1', 0, 'Asia/Tokyo', '1.0.0', '26.0', 1, 0)",
  );
  sql.exec(
    "INSERT INTO sync_push_logs (sync_request_log_id, is_final_batch) VALUES ('request-1', 1)",
  );
  sql.exec(
    "INSERT INTO sync_write_receipts (id, sync_request_log_id, position_in_request, kind, record_type, record_id, result) VALUES ('receipt-1', 'request-1', 0, 'delete', 'meal', 'meal-gone', 'applied')",
  );
  sql.exec("INSERT INTO dish_deletions (dish_id) VALUES ('dish-gone')");
  sql.exec(
    "INSERT INTO sync_write_dish_deletions (dish_id, sync_write_receipt_id) VALUES ('dish-gone', 'receipt-1')",
  );
  sql.exec("INSERT INTO ingredient_deletions (ingredient_id) VALUES ('ingredient-gone')");
  sql.exec(
    "INSERT INTO sync_write_ingredient_deletions (ingredient_id, sync_write_receipt_id) VALUES ('ingredient-gone', 'receipt-1')",
  );
};

describe("Durable Object の移行の版 8（文章と会話の表）", () => {
  describe("版 7 までの形の食事・推定・料理・材料・控えがあるとき", () => {
    let account: DurableObjectStub;
    let rowsBefore: Record<string, unknown[]>;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      rowsBefore = await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 6),
        );
        seedVersion6Rows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 7),
        );
        const rows = readAllRows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 8),
        );
        return rows;
      });
    });

    test("文章と会話の 20 の表ができること", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('sent_texts', 'sent_text_classifications', 'sent_text_conversation_resends', 'sent_text_resends', 'conversation_resend_meal_deletions', 'sent_text_meals', 'estimation_created_meals', 'meal_eaten_at_estimations', 'reply_requests', 'classification_reply_requests', 'resend_reply_requests', 'conversation_resend_reply_requests', 'reply_request_halts', 'reply_generations', 'reply_generation_attempts', 'reply_generation_attempt_results', 'reply_generation_attempt_errors', 'reply_generation_abandonments', 'ai_utterances', 'ai_utterance_meals') ORDER BY name",
          )
          .toArray()
          .map(({ name }) => name),
      );
      expect(tables).toEqual([
        "ai_utterance_meals",
        "ai_utterances",
        "classification_reply_requests",
        "conversation_resend_meal_deletions",
        "conversation_resend_reply_requests",
        "estimation_created_meals",
        "meal_eaten_at_estimations",
        "reply_generation_abandonments",
        "reply_generation_attempt_errors",
        "reply_generation_attempt_results",
        "reply_generation_attempts",
        "reply_generations",
        "reply_request_halts",
        "reply_requests",
        "resend_reply_requests",
        "sent_text_classifications",
        "sent_text_conversation_resends",
        "sent_text_meals",
        "sent_text_resends",
        "sent_texts",
      ]);
    });

    test("文章と会話の 6 つの索引が、それぞれの表にできること", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT name, tbl_name FROM sqlite_schema WHERE type = 'index' AND name IN ('sent_texts_sent_at', 'sent_text_meals_sent_text_id', 'meal_eaten_at_estimations_eaten_at', 'reply_requests_sent_text_id', 'reply_requests_counted_on', 'reply_generation_attempts_reply_generation_id') ORDER BY name",
          )
          .toArray(),
      );
      expect(indexes).toEqual([
        { name: "meal_eaten_at_estimations_eaten_at", tbl_name: "meal_eaten_at_estimations" },
        {
          name: "reply_generation_attempts_reply_generation_id",
          tbl_name: "reply_generation_attempts",
        },
        { name: "reply_requests_counted_on", tbl_name: "reply_requests" },
        { name: "reply_requests_sent_text_id", tbl_name: "reply_requests" },
        { name: "sent_text_meals_sent_text_id", tbl_name: "sent_text_meals" },
        { name: "sent_texts_sent_at", tbl_name: "sent_texts" },
      ]);
    });

    test("既存の表の行が変わらないこと", async () => {
      const rowsAfter = await runInAccount(account, readAllRows);
      expect(
        Object.fromEntries(Object.keys(rowsBefore).map((name) => [name, rowsAfter[name]])),
      ).toEqual(rowsBefore);
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });
  });
});

describe("Durable Object の移行の版 9（目標・推定消費カロリー・1日の目安の表）", () => {
  describe("版 8 までの形の食事・推定・料理・材料・控えがあるとき", () => {
    let account: DurableObjectStub;
    let rowsBefore: Record<string, unknown[]>;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      rowsBefore = await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 6),
        );
        seedVersion6Rows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 8),
        );
        const rows = readAllRows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 9),
        );
        return rows;
      });
    });

    test("目標・推定消費カロリー・1日の目安の 8 つの表ができること", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('goals', 'weight_change_goals', 'goal_closures', 'goal_decision_receipts', 'expenditure_estimates', 'initial_expenditure_estimates', 'daily_guides', 'daily_guide_limit_hits') ORDER BY name",
          )
          .toArray()
          .map(({ name }) => name),
      );
      expect(tables).toEqual([
        "daily_guide_limit_hits",
        "daily_guides",
        "expenditure_estimates",
        "goal_closures",
        "goal_decision_receipts",
        "goals",
        "initial_expenditure_estimates",
        "weight_change_goals",
      ]);
    });

    test("3 つの一意の索引が、それぞれの表にできること", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT s.name AS name, s.tbl_name AS tbl_name, l.\"unique\" AS is_unique FROM sqlite_schema AS s JOIN pragma_index_list(s.tbl_name) AS l ON l.name = s.name WHERE s.type = 'index' AND s.name IN ('goal_closures_next_goal_id', 'goal_decision_receipts_goal_id', 'daily_guides_goal_id') ORDER BY s.name",
          )
          .toArray(),
      );
      expect(indexes).toEqual([
        { name: "daily_guides_goal_id", tbl_name: "daily_guides", is_unique: 1 },
        { name: "goal_closures_next_goal_id", tbl_name: "goal_closures", is_unique: 1 },
        {
          name: "goal_decision_receipts_goal_id",
          tbl_name: "goal_decision_receipts",
          is_unique: 1,
        },
      ]);
    });

    test("既存の表の行が変わらないこと", async () => {
      const rowsAfter = await runInAccount(account, readAllRows);
      expect(
        Object.fromEntries(Object.keys(rowsBefore).map((name) => [name, rowsAfter[name]])),
      ).toEqual(rowsBefore);
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });
  });
});

const seedVersion9GoalRows = (sql: Sql) => {
  sql.exec(
    "INSERT INTO goals (id, started_on, starting_weight_trend_kg, target_weight_kg, decided_at, time_zone) VALUES ('goal-1', '2026-09-01', 70, 65, 0, 'Asia/Tokyo'), ('goal-2', '2026-09-08', 69.5, 69.5, 1, 'Asia/Tokyo')",
  );
  sql.exec(
    "INSERT INTO weight_change_goals (goal_id, deadline_on, pace_plan) VALUES ('goal-1', '2026-12-31', 'standard')",
  );
  sql.exec("INSERT INTO goal_closures (goal_id, next_goal_id) VALUES ('goal-1', 'goal-2')");
  sql.exec(
    "INSERT INTO expenditure_estimates (id, effective_on, expenditure_kcal, estimated_at) VALUES ('estimate-1', '2026-09-01', 2200, 0)",
  );
  sql.exec(
    "INSERT INTO initial_expenditure_estimates (expenditure_estimate_id, source) VALUES ('estimate-1', 'formula')",
  );
  sql.exec(
    "INSERT INTO daily_guides (id, goal_id, expenditure_estimate_id, effective_on, energy_kcal, protein_g, fat_g, carbohydrate_g) VALUES ('guide-1', 'goal-1', 'estimate-1', '2026-09-01', 1800, 100, 50, 230), ('guide-2', 'goal-2', 'estimate-1', '2026-09-08', 2200, 100, 60, 300)",
  );
};

describe("Durable Object の移行の版 10（週の見直しと目標の経過の表）", () => {
  describe("版 9 までの形の食事・料理・材料・控え・目標・推定・1日の目安があるとき", () => {
    let account: DurableObjectStub;
    let rowsBefore: Record<string, unknown[]>;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      rowsBefore = await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 6),
        );
        seedVersion6Rows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 9),
        );
        seedVersion9GoalRows(state.storage.sql);
        const rows = readAllRows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 10),
        );
        return rows;
      });
    });

    test("週の見直しと目標の経過の 7 つの表ができること", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('weekly_reviews', 'deferred_weekly_reviews', 'reviewed_expenditure_estimates', 'reviewed_daily_guides', 'goal_achievements', 'goal_deadline_confirmations', 'post_deadline_maintenance_goals') ORDER BY name",
          )
          .toArray()
          .map(({ name }) => name),
      );
      expect(tables).toEqual([
        "deferred_weekly_reviews",
        "goal_achievements",
        "goal_deadline_confirmations",
        "post_deadline_maintenance_goals",
        "reviewed_daily_guides",
        "reviewed_expenditure_estimates",
        "weekly_reviews",
      ]);
    });

    test("2 つの一意の索引が、それぞれの表にできること", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT s.name AS name, s.tbl_name AS tbl_name, l.\"unique\" AS is_unique FROM sqlite_schema AS s JOIN pragma_index_list(s.tbl_name) AS l ON l.name = s.name WHERE s.type = 'index' AND s.name IN ('weekly_reviews_effective_on', 'reviewed_expenditure_estimates_weekly_review_id') ORDER BY s.name",
          )
          .toArray(),
      );
      expect(indexes).toEqual([
        {
          name: "reviewed_expenditure_estimates_weekly_review_id",
          tbl_name: "reviewed_expenditure_estimates",
          is_unique: 1,
        },
        { name: "weekly_reviews_effective_on", tbl_name: "weekly_reviews", is_unique: 1 },
      ]);
    });

    test("既存の表の行が変わらないこと", async () => {
      const rowsAfter = await runInAccount(account, readAllRows);
      expect(
        Object.fromEntries(Object.keys(rowsBefore).map((name) => [name, rowsAfter[name]])),
      ).toEqual(rowsBefore);
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });
  });
});

const seedVersion10Rows = (sql: Sql) => {
  sql.exec(
    "INSERT INTO first_sign_ins (id, started_on, signed_in_at, time_zone) VALUES ('first-sign-in-1', '2026-09-01', 0, 'Asia/Tokyo')",
  );
  sql.exec(
    "INSERT INTO weekly_reviews (id, effective_on, reviewed_at, time_zone) VALUES ('review-1', '2026-09-08', 0, 'Asia/Tokyo')",
  );
  sql.exec(
    "INSERT INTO deferred_weekly_reviews (weekly_review_id, goal_id, reason) VALUES ('review-1', 'goal-1', 'within_first_week')",
  );
};

describe("Durable Object の移行の版 11（課金の表）", () => {
  describe("版 10 までの形の食事・料理・材料・控え・目標・週の見直し・最初のサインインがあるとき", () => {
    let account: DurableObjectStub;
    let rowsBefore: Record<string, unknown[]>;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      rowsBefore = await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 6),
        );
        seedVersion6Rows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 9),
        );
        seedVersion9GoalRows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 10),
        );
        seedVersion10Rows(state.storage.sql);
        const rows = readAllRows(state.storage.sql);
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 11),
        );
        return rows;
      });
    });

    test("課金の 15 の表ができること", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND name IN ('subscriptions', 'app_store_subscriptions', 'subscription_transactions', 'app_store_subscription_transactions', 'subscription_transaction_revocations', 'subscription_transaction_revocation_reversals', 'subscription_billing_failures', 'subscription_grace_periods', 'subscription_receipts', 'app_store_notification_receipts', 'subscription_transaction_report_receipts', 'free_trial_exclusions', 'estimation_holds', 'reply_request_subscription_halts', 'terms_agreements') ORDER BY name",
          )
          .toArray()
          .map(({ name }) => name),
      );
      expect(tables).toEqual([
        "app_store_notification_receipts",
        "app_store_subscription_transactions",
        "app_store_subscriptions",
        "estimation_holds",
        "free_trial_exclusions",
        "reply_request_subscription_halts",
        "subscription_billing_failures",
        "subscription_grace_periods",
        "subscription_receipts",
        "subscription_transaction_report_receipts",
        "subscription_transaction_revocation_reversals",
        "subscription_transaction_revocations",
        "subscription_transactions",
        "subscriptions",
        "terms_agreements",
      ]);
    });

    test("3 つの一意の索引が、それぞれの表にできること", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT s.name AS name, s.tbl_name AS tbl_name, l.\"unique\" AS is_unique FROM sqlite_schema AS s JOIN pragma_index_list(s.tbl_name) AS l ON l.name = s.name WHERE s.type = 'index' AND s.name IN ('app_store_subscriptions_environment', 'app_store_subscription_transactions_app_store_transaction_id', 'app_store_notification_receipts_notification_uuid') ORDER BY s.name",
          )
          .toArray(),
      );
      expect(indexes).toEqual([
        {
          name: "app_store_notification_receipts_notification_uuid",
          tbl_name: "app_store_notification_receipts",
          is_unique: 1,
        },
        {
          name: "app_store_subscription_transactions_app_store_transaction_id",
          tbl_name: "app_store_subscription_transactions",
          is_unique: 1,
        },
        {
          name: "app_store_subscriptions_environment",
          tbl_name: "app_store_subscriptions",
          is_unique: 1,
        },
      ]);
    });

    test("既存の表の行が変わらないこと", async () => {
      const rowsAfter = await runInAccount(account, readAllRows);
      expect(
        Object.fromEntries(Object.keys(rowsBefore).map((name) => [name, rowsAfter[name]])),
      ).toEqual(rowsBefore);
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });
  });
});

const readAllRows = (sql: Sql): Record<string, unknown[]> =>
  Object.fromEntries(
    sql
      .exec<{ name: string }>(
        "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name <> 'durable_object_migrations' ORDER BY name",
      )
      .toArray()
      .map(({ name }) => [name, sql.exec(`SELECT * FROM "${name}" ORDER BY rowid`).toArray()]),
  );

const importedCorrected = recordIdSchema.parse("e1000000-0000-4000-8000-000000000000");
const importedUncorrected = recordIdSchema.parse("e2000000-0000-4000-8000-000000000000");
const manualCorrectedOnce = recordIdSchema.parse("e3000000-0000-4000-8000-000000000000");
const manualCorrectedTwice = recordIdSchema.parse("e4000000-0000-4000-8000-000000000000");

describe("Durable Object の移行の版 14（体重の修正と時刻の修正）", () => {
  describe("版 13 までの形の、直した体重記録と直していない体重記録があるとき", () => {
    let account: DurableObjectStub;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 13),
        );
        seedVersion13WeightRows(state.storage.sql);
        applyDurableObjectMigrations(state.storage, durableObjectMigrations);
      });
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });

    test("体重記録の版の列が無くなり、ほかの列が残ること", async () => {
      const columns = await runInAccount(account, (sql) =>
        sql
          .exec<{ name: string }>("SELECT name FROM pragma_table_info('weight_records')")
          .toArray()
          .map(({ name }) => name),
      );
      expect(columns).toEqual(["id", "weight_kg", "measured_at", "time_zone"]);
    });

    test("取り込みと体脂肪率の行が残ること", async () => {
      const rows = await runInAccount(account, (sql) => ({
        imported: sql
          .exec("SELECT weight_record_id FROM imported_weight_records ORDER BY weight_record_id")
          .toArray(),
        bodyFat: sql.exec("SELECT weight_record_id FROM imported_body_fat_percentages").toArray(),
      }));
      expect(rows).toEqual({
        imported: [
          { weight_record_id: importedCorrected },
          { weight_record_id: importedUncorrected },
        ],
        bodyFat: [{ weight_record_id: importedCorrected }],
      });
    });

    test("直した記録ごとに、いちばんあとに当てた直す控えへ、体重の修正を1行置くこと", async () => {
      const corrections = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT sync_write_receipt_id, weight_kg FROM weight_record_weight_corrections ORDER BY sync_write_receipt_id",
          )
          .toArray(),
      );
      expect(corrections).toEqual([
        { sync_write_receipt_id: "update-imported", weight_kg: 71.0 },
        { sync_write_receipt_id: "update-manual-once", weight_kg: 65.0 },
        { sync_write_receipt_id: "update-manual-twice-later", weight_kg: 80.0 },
      ]);
    });

    test("時刻の修正は、直した手の記録にだけ置くこと", async () => {
      const corrections = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT sync_write_receipt_id, measured_at, time_zone FROM weight_record_measured_at_corrections ORDER BY sync_write_receipt_id",
          )
          .toArray(),
      );
      expect(corrections).toEqual([
        {
          sync_write_receipt_id: "update-manual-once",
          measured_at: 3_000,
          time_zone: "America/Los_Angeles",
        },
        {
          sync_write_receipt_id: "update-manual-twice-later",
          measured_at: 4_000,
          time_zone: "Asia/Tokyo",
        },
      ]);
    });

    test("今の値が移行の前と同じで、版が 1 ＋ 当てた直す控えの数になること", async () => {
      const records = await runInDurableObject(account, (_, state) => {
        const store = createWeightRecordStore(drizzle(state.storage));
        return [importedCorrected, importedUncorrected, manualCorrectedOnce, manualCorrectedTwice]
          .map((id) => store.find(id))
          .map((record) => ({
            weightKg: record?.weightKg,
            measuredAt: record?.measuredAt.getTime(),
            timeZone: record?.timeZone,
            version: record?.version,
          }));
      });
      expect(records).toEqual([
        { weightKg: 71.0, measuredAt: 1_000, timeZone: "Asia/Tokyo", version: 2 },
        { weightKg: 72.0, measuredAt: 2_000, timeZone: "Asia/Tokyo", version: 1 },
        // 当てた直す控えが1つなので、版 3 から版 2 に下がる（#977 の「版」の稀な場面）
        { weightKg: 65.0, measuredAt: 3_000, timeZone: "America/Los_Angeles", version: 2 },
        { weightKg: 80.0, measuredAt: 4_000, timeZone: "Asia/Tokyo", version: 3 },
      ]);
    });

    test("直した取り込みの記録だけを、直したと見ること", async () => {
      const corrected = await runInDurableObject(account, (_, state) => {
        const store = createWeightRecordStore(drizzle(state.storage));
        return [store.hasCorrection(importedCorrected), store.hasCorrection(importedUncorrected)];
      });
      expect(corrected).toEqual([true, false]);
    });
  });
});

const seedVersion13WeightRows = (sql: Sql) => {
  sql.exec(
    "INSERT INTO sync_request_logs (id, device_id, received_at, time_zone, app_version, os_version, pending_write_count, pending_photo_count) VALUES ('request-1', 'device-1', 0, 'Asia/Tokyo', '1.0.0', '26.0', 1, 0)",
  );
  sql.exec(
    "INSERT INTO sync_push_logs (sync_request_log_id, is_final_batch) VALUES ('request-1', 1)",
  );
  const records = [
    {
      id: importedCorrected,
      weightKg: 71.0,
      measuredAt: 1_000,
      timeZone: "Asia/Tokyo",
      version: 2,
    },
    {
      id: importedUncorrected,
      weightKg: 72.0,
      measuredAt: 2_000,
      timeZone: "Asia/Tokyo",
      version: 1,
    },
    {
      id: manualCorrectedOnce,
      weightKg: 65.0,
      measuredAt: 3_000,
      timeZone: "America/Los_Angeles",
      version: 3,
    },
    {
      id: manualCorrectedTwice,
      weightKg: 80.0,
      measuredAt: 4_000,
      timeZone: "Asia/Tokyo",
      version: 3,
    },
  ];
  for (const { id, weightKg, measuredAt, timeZone, version } of records) {
    sql.exec(
      "INSERT INTO weight_records (id, weight_kg, measured_at, time_zone, version) VALUES (?, ?, ?, ?, ?)",
      id,
      weightKg,
      measuredAt,
      timeZone,
      version,
    );
  }
  for (const id of [importedCorrected, importedUncorrected]) {
    sql.exec(
      "INSERT INTO imported_weight_records (weight_record_id, source_app_name, source_bundle_id, healthkit_sample_uuid) VALUES (?, 'Withings', 'com.withings.wiScaleNG', ?)",
      id,
      `sample-${id}`,
    );
  }
  sql.exec(
    "INSERT INTO imported_body_fat_percentages (weight_record_id, body_fat_percentage, healthkit_sample_uuid) VALUES (?, 18.5, 'body-fat-sample')",
    importedCorrected,
  );
  const receipts = [
    { id: "create-imported", kind: "create", recordId: importedCorrected, sequence: 1 },
    { id: "update-imported", kind: "update", recordId: importedCorrected, sequence: 2 },
    { id: "create-imported-2", kind: "create", recordId: importedUncorrected, sequence: 3 },
    { id: "create-manual-once", kind: "create", recordId: manualCorrectedOnce, sequence: 4 },
    { id: "update-manual-once", kind: "update", recordId: manualCorrectedOnce, sequence: 5 },
    {
      id: "update-manual-once-rejected",
      kind: "update",
      recordId: manualCorrectedOnce,
      sequence: undefined,
    },
    { id: "create-manual-twice", kind: "create", recordId: manualCorrectedTwice, sequence: 6 },
    {
      id: "update-manual-twice-later",
      kind: "update",
      recordId: manualCorrectedTwice,
      sequence: 8,
    },
    {
      id: "update-manual-twice-earlier",
      kind: "update",
      recordId: manualCorrectedTwice,
      sequence: 7,
    },
  ];
  for (const [position, { id, kind, recordId, sequence }] of receipts.entries()) {
    sql.exec(
      "INSERT INTO sync_write_receipts (id, sync_request_log_id, position_in_request, kind, record_type, record_id, result) VALUES (?, 'request-1', ?, ?, 'weight_record', ?, ?)",
      id,
      position,
      kind,
      recordId,
      sequence === undefined ? "rejected" : "applied",
    );
    if (sequence === undefined) {
      sql.exec(
        "INSERT INTO sync_write_rejections (sync_write_receipt_id, reason) VALUES (?, 'out_of_range')",
        id,
      );
      continue;
    }
    sql.exec(
      "INSERT INTO record_changes (sequence, record_type, record_id) VALUES (?, 'weight_record', ?)",
      sequence,
      recordId,
    );
    sql.exec(
      "INSERT INTO sync_write_record_changes (record_change_sequence, sync_write_receipt_id) VALUES (?, ?)",
      sequence,
      id,
    );
  }
};

const deleteDishRow = (account: DurableObjectStub, dishId: string): Promise<void> =>
  runInAccount(account, (sql) => {
    sql.exec("DELETE FROM dishes WHERE id = ?", dishId);
  });

const recordIdOf = (serial: number) =>
  recordIdSchema.parse(`f0000000-0000-4000-8000-${String(serial).padStart(12, "0")}`);

const v15 = {
  mealA: recordIdOf(1),
  dishA: recordIdOf(2),
  a1: recordIdOf(3),
  a2: recordIdOf(4),
  a3: recordIdOf(5),
  mealB: recordIdOf(10),
  dishB: recordIdOf(11),
  b1: recordIdOf(12),
  b2: recordIdOf(13),
  b3: recordIdOf(14),
  dishB2: recordIdOf(15),
  b2Old: recordIdOf(16),
  mealC: recordIdOf(20),
  dishC: recordIdOf(21),
  c1: recordIdOf(22),
  c2: recordIdOf(23),
  c3: recordIdOf(24),
  mealD: recordIdOf(30),
  dishD: recordIdOf(31),
  d1: recordIdOf(32),
  d2: recordIdOf(33),
  d3: recordIdOf(34),
  dishDPrime: recordIdOf(35),
  dPrime1: recordIdOf(36),
  dPrime2: recordIdOf(37),
  dPrime3: recordIdOf(38),
  dPrime4: recordIdOf(39),
  mealE: recordIdOf(40),
  dishE: recordIdOf(41),
  e1: recordIdOf(42),
  goneSourceDish: recordIdOf(43),
  goneSourceIngredient: recordIdOf(44),
  mealGone: recordIdOf(50),
  dishGone: recordIdOf(51),
  ingredientGone: recordIdOf(52),
  mealGoneCopy: recordIdOf(53),
  dishGoneCopy: recordIdOf(54),
  ingredientGoneCopy: recordIdOf(55),
  mealRejected: recordIdOf(56),
  dishRejected: recordIdOf(57),
  ingredientRejected: recordIdOf(58),
};

const v15CopyInvariantValuesOfA = {
  rice: {
    name: "ご飯",
    unit: "g",
    edibleGramsPerUnit: 1,
    positionInDish: 0,
    nutrientSource: { type: "food_composition", foodNumber: "01088" },
    nutrients: { energy_kcal: 1.56, carbohydrate_g: 0.371 },
  },
  topping: {
    name: "親子丼の具",
    unit: "パック",
    edibleGramsPerUnit: 120,
    positionInDish: 1,
    nutrientSource: { type: "nutrition_label", labelBasisGrams: 100 },
    nutrients: { energy_kcal: 150, protein_g: 12 },
  },
  garnish: {
    name: "三つ葉",
    unit: "g",
    edibleGramsPerUnit: 1,
    positionInDish: 2,
    nutrientSource: { type: "estimated" },
    nutrients: { energy_kcal: 0.19 },
  },
};

const v15Dishes = [
  v15.dishA,
  v15.dishB,
  v15.dishB2,
  v15.dishC,
  v15.dishD,
  v15.dishDPrime,
  v15.dishE,
  v15.dishGone,
  v15.dishGoneCopy,
  v15.dishRejected,
];

const v15Meals = [
  v15.mealA,
  v15.mealB,
  v15.mealC,
  v15.mealD,
  v15.mealE,
  v15.mealGone,
  v15.mealGoneCopy,
  v15.mealRejected,
];

const v15Ingredients = [
  v15.a1,
  v15.a2,
  v15.a3,
  v15.b1,
  v15.b2,
  v15.b3,
  v15.b2Old,
  v15.c1,
  v15.c2,
  v15.c3,
  v15.d1,
  v15.d2,
  v15.d3,
  v15.dPrime1,
  v15.dPrime2,
  v15.dPrime3,
  v15.dPrime4,
  v15.e1,
  v15.ingredientGone,
  v15.ingredientGoneCopy,
  v15.ingredientRejected,
];

type SeededIngredient = {
  id: string;
  dishId: string;
  name: string;
  quantity: number;
  unit: string;
  grams: number;
  position: number;
  source: { foodNumber: string } | { labelBasisGrams: number } | "estimated";
  nutrients: Record<string, number>;
};

const createVersion15Seeder = (sql: Sql) => {
  let receiptPosition = 0;
  let changeSequence = 0;
  sql.exec(
    "INSERT INTO sync_request_logs (id, device_id, received_at, time_zone, app_version, os_version, pending_write_count, pending_photo_count) VALUES ('request-1', 'device-1', 0, 'Asia/Tokyo', '1.0.0', '26.0', 1, 0)",
  );
  sql.exec(
    "INSERT INTO sync_push_logs (sync_request_log_id, is_final_batch) VALUES ('request-1', 1)",
  );
  const insertReceipt = (
    id: string,
    { kind, recordType, recordId }: { kind: string; recordType: string; recordId: string },
    rejection?: string,
  ) => {
    sql.exec(
      "INSERT INTO sync_write_receipts (id, sync_request_log_id, position_in_request, kind, record_type, record_id, result) VALUES (?, 'request-1', ?, ?, ?, ?, ?)",
      id,
      receiptPosition++,
      kind,
      recordType,
      recordId,
      rejection === undefined ? "applied" : "rejected",
    );
    if (rejection !== undefined) {
      sql.exec(
        "INSERT INTO sync_write_rejections (sync_write_receipt_id, reason) VALUES (?, ?)",
        id,
        rejection,
      );
      return;
    }
    changeSequence += 1;
    sql.exec(
      "INSERT INTO record_changes (sequence, record_type, record_id) VALUES (?, ?, ?)",
      changeSequence,
      recordType,
      recordId,
    );
    sql.exec(
      "INSERT INTO sync_write_record_changes (record_change_sequence, sync_write_receipt_id) VALUES (?, ?)",
      changeSequence,
      id,
    );
  };
  const insertMeal = (id: string, entryMethod: string) => {
    sql.exec(
      "INSERT INTO meals (id, eaten_at, eaten_at_utc_offset_seconds, sent_at, sent_time_zone, entry_method) VALUES (?, 0, 32400, 0, 'Asia/Tokyo', ?)",
      id,
      entryMethod,
    );
    insertReceipt(`create-${id}`, { kind: "create", recordType: "meal", recordId: id });
  };
  const insertEstimation = (
    id: string,
    target: { mealId: string } | { dishId: string },
    { startedAt, end }: { startedAt: number; end: "estimated" | "abandoned" },
  ) => {
    const scheduleId = `schedule-of-${id}`;
    sql.exec(
      "INSERT INTO estimation_schedules (id, due_at, counted_on) VALUES (?, ?, '2026-12-01')",
      scheduleId,
      startedAt,
    );
    if ("mealId" in target) {
      sql.exec(
        "INSERT INTO meal_estimation_schedules (estimation_schedule_id, meal_id) VALUES (?, ?)",
        scheduleId,
        target.mealId,
      );
    } else {
      sql.exec(
        "INSERT INTO dish_estimation_schedules (estimation_schedule_id, dish_id) VALUES (?, ?)",
        scheduleId,
        target.dishId,
      );
    }
    sql.exec(
      "INSERT INTO estimations (id, estimation_schedule_id, started_at) VALUES (?, ?, ?)",
      id,
      scheduleId,
      startedAt,
    );
    if (end === "abandoned") {
      sql.exec(
        "INSERT INTO estimation_abandonments (estimation_id, abandoned_at) VALUES (?, ?)",
        id,
        startedAt + 1000,
      );
    } else {
      sql.exec(
        "INSERT INTO estimation_completions (estimation_id, completed_at, result) VALUES (?, ?, 'estimated')",
        id,
        startedAt + 1000,
      );
    }
  };
  const insertDish = (id: string, mealId: string, name: string, position: number) => {
    sql.exec(
      "INSERT INTO dishes (id, meal_id, name, position_in_meal) VALUES (?, ?, ?, ?)",
      id,
      mealId,
      name,
      position,
    );
  };
  const applyEstimation = (
    dishId: string,
    estimationId: string,
    quantity?: { quantity: number; unit: string },
  ) => {
    sql.exec(
      "INSERT INTO dish_estimation_applications (dish_id, estimation_id) VALUES (?, ?)",
      dishId,
      estimationId,
    );
    if (quantity !== undefined) {
      sql.exec(
        "INSERT INTO dish_estimated_quantities (dish_id, estimation_id, quantity, unit) VALUES (?, ?, ?, ?)",
        dishId,
        estimationId,
        quantity.quantity,
        quantity.unit,
      );
    }
  };
  const insertIngredientDetails = (
    { id, source, nutrients }: SeededIngredient,
    tables: { foodComposition: string; nutritionLabel: string; nutrients: string; column: string },
  ) => {
    if (typeof source === "object" && "foodNumber" in source) {
      sql.exec(
        `INSERT INTO ${tables.foodComposition} (${tables.column}, food_number) VALUES (?, ?)`,
        id,
        source.foodNumber,
      );
    }
    if (typeof source === "object" && "labelBasisGrams" in source) {
      sql.exec(
        `INSERT INTO ${tables.nutritionLabel} (${tables.column}, label_basis_grams) VALUES (?, ?)`,
        id,
        source.labelBasisGrams,
      );
    }
    for (const [nutrient, amount] of Object.entries(nutrients)) {
      sql.exec(
        `INSERT INTO ${tables.nutrients} (id, ${tables.column}, nutrient, amount_per_basis) VALUES (?, ?, ?, ?)`,
        `nutrient-${nutrient}-of-${id}`,
        id,
        nutrient,
        amount,
      );
    }
  };
  const insertEstimatedIngredient = (estimationId: string, ingredient: SeededIngredient) => {
    sql.exec(
      "INSERT INTO ingredients (id, dish_id, estimation_id, name, quantity, unit, edible_grams_per_unit, position_in_dish) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ingredient.id,
      ingredient.dishId,
      estimationId,
      ingredient.name,
      ingredient.quantity,
      ingredient.unit,
      ingredient.grams,
      ingredient.position,
    );
    insertIngredientDetails(ingredient, {
      foodComposition: "food_composition_ingredients",
      nutritionLabel: "nutrition_label_ingredients",
      nutrients: "ingredient_nutrients",
      column: "ingredient_id",
    });
  };
  const insertCopiedIngredient = (
    { sourceIngredientId, quantitySource }: { sourceIngredientId: string; quantitySource: string },
    ingredient: SeededIngredient,
  ) => {
    sql.exec(
      "INSERT INTO copied_ingredients (id, dish_id, source_ingredient_id, name, quantity, quantity_source, unit, edible_grams_per_unit, position_in_dish) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ingredient.id,
      ingredient.dishId,
      sourceIngredientId,
      ingredient.name,
      ingredient.quantity,
      quantitySource,
      ingredient.unit,
      ingredient.grams,
      ingredient.position,
    );
    insertIngredientDetails(ingredient, {
      foodComposition: "food_composition_copied_ingredients",
      nutritionLabel: "nutrition_label_copied_ingredients",
      nutrients: "copied_ingredient_nutrients",
      column: "copied_ingredient_id",
    });
  };
  const copyDish = (
    receiptId: string,
    { dishId, sourceDishId }: { dishId: string; sourceDishId: string },
    quantity?: { quantity: number; unit: string; source: string },
  ) => {
    sql.exec(
      "INSERT INTO dish_copies (dish_id, source_dish_id, sync_write_receipt_id) VALUES (?, ?, ?)",
      dishId,
      sourceDishId,
      receiptId,
    );
    if (quantity !== undefined) {
      sql.exec(
        "INSERT INTO dish_copy_quantities (dish_id, quantity, unit, quantity_source) VALUES (?, ?, ?, ?)",
        dishId,
        quantity.quantity,
        quantity.unit,
        quantity.source,
      );
    }
  };
  const correctDish = (
    dishId: string,
    correction: {
      name?: string;
      quantity?: { value: number; proportions: Record<string, number>; copied: boolean };
    },
  ) => {
    const receiptId = `update-${dishId}-${changeSequence + 1}`;
    insertReceipt(receiptId, { kind: "update", recordType: "dish", recordId: dishId });
    if (correction.quantity !== undefined) {
      sql.exec(
        "INSERT INTO dish_quantity_corrections (sync_write_receipt_id, quantity) VALUES (?, ?)",
        receiptId,
        correction.quantity.value,
      );
      for (const [ingredientId, quantity] of Object.entries(correction.quantity.proportions)) {
        sql.exec(
          correction.quantity.copied
            ? "INSERT INTO dish_quantity_correction_copied_ingredients (sync_write_receipt_id, copied_ingredient_id, quantity) VALUES (?, ?, ?)"
            : "INSERT INTO dish_quantity_correction_ingredients (sync_write_receipt_id, ingredient_id, quantity) VALUES (?, ?, ?)",
          receiptId,
          ingredientId,
          quantity,
        );
      }
    }
    if (correction.name !== undefined) {
      sql.exec(
        "INSERT INTO dish_name_corrections (sync_write_receipt_id, name) VALUES (?, ?)",
        receiptId,
        correction.name,
      );
    }
  };
  const correctIngredient = (ingredientId: string, quantity: number) => {
    const receiptId = `update-${ingredientId}-${changeSequence + 1}`;
    insertReceipt(receiptId, { kind: "update", recordType: "ingredient", recordId: ingredientId });
    sql.exec(
      "INSERT INTO ingredient_quantity_corrections (sync_write_receipt_id, quantity) VALUES (?, ?)",
      receiptId,
      quantity,
    );
  };
  const markDeleted = (
    receiptId: string,
    { dishIds, ingredientIds }: { dishIds: string[]; ingredientIds: string[] },
  ) => {
    sql.exec("INSERT INTO meal_deletions (sync_write_receipt_id) VALUES (?)", receiptId);
    for (const dishId of dishIds) {
      sql.exec(
        "INSERT INTO dish_deletions (dish_id, sync_write_receipt_id) VALUES (?, ?)",
        dishId,
        receiptId,
      );
    }
    for (const ingredientId of ingredientIds) {
      sql.exec(
        "INSERT INTO ingredient_deletions (ingredient_id, sync_write_receipt_id) VALUES (?, ?)",
        ingredientId,
        receiptId,
      );
    }
  };

  return {
    insertReceipt,
    insertMeal,
    insertEstimation,
    insertDish,
    applyEstimation,
    insertEstimatedIngredient,
    insertCopiedIngredient,
    copyDish,
    correctDish,
    correctIngredient,
    markDeleted,
  };
};

type Version15Seeder = ReturnType<typeof createVersion15Seeder>;

const seedEstimatedDish = (seeder: Version15Seeder) => {
  const {
    insertMeal,
    insertEstimation,
    insertDish,
    applyEstimation,
    insertEstimatedIngredient,
    correctDish,
    correctIngredient,
  } = seeder;
  insertMeal(v15.mealA, "captured");
  insertEstimation("estimation-a", { mealId: v15.mealA }, { startedAt: 1000, end: "estimated" });
  insertDish(v15.dishA, v15.mealA, "親子丼", 0);
  applyEstimation(v15.dishA, "estimation-a", { quantity: 1, unit: "杯" });
  const ingredientsOfA: SeededIngredient[] = [
    {
      id: v15.a1,
      dishId: v15.dishA,
      name: "ご飯",
      quantity: 200,
      unit: "g",
      grams: 1,
      position: 0,
      source: { foodNumber: "01088" },
      nutrients: { energy_kcal: 1.56, carbohydrate_g: 0.371 },
    },
    {
      id: v15.a2,
      dishId: v15.dishA,
      name: "親子丼の具",
      quantity: 1,
      unit: "パック",
      grams: 120,
      position: 1,
      source: { labelBasisGrams: 100 },
      nutrients: { energy_kcal: 150, protein_g: 12 },
    },
    {
      id: v15.a3,
      dishId: v15.dishA,
      name: "三つ葉",
      quantity: 2,
      unit: "g",
      grams: 1,
      position: 2,
      source: "estimated",
      nutrients: { energy_kcal: 0.19 },
    },
  ];
  for (const ingredient of ingredientsOfA) {
    insertEstimatedIngredient("estimation-a", ingredient);
  }
  correctDish(v15.dishA, {
    quantity: {
      value: 1.5,
      proportions: { [v15.a1]: 300, [v15.a2]: 1.5, [v15.a3]: 3 },
      copied: false,
    },
  });
  correctIngredient(v15.a2, 2);
  return ingredientsOfA;
};

const seedReestimatedDishes = (seeder: Version15Seeder) => {
  const {
    insertMeal,
    insertEstimation,
    insertDish,
    applyEstimation,
    insertEstimatedIngredient,
    correctDish,
  } = seeder;
  insertMeal(v15.mealB, "captured");
  insertEstimation("estimation-b", { mealId: v15.mealB }, { startedAt: 1000, end: "estimated" });
  insertDish(v15.dishB, v15.mealB, "焼き魚", 0);
  insertDish(v15.dishB2, v15.mealB, "みそ汁", 1);
  applyEstimation(v15.dishB, "estimation-b", { quantity: 1, unit: "皿" });
  applyEstimation(v15.dishB2, "estimation-b", { quantity: 1, unit: "杯" });
  insertEstimatedIngredient("estimation-b", {
    id: v15.b1,
    dishId: v15.dishB,
    name: "鮭",
    quantity: 80,
    unit: "g",
    grams: 1,
    position: 0,
    source: { foodNumber: "10134" },
    nutrients: { energy_kcal: 1.24 },
  });
  insertEstimatedIngredient("estimation-b", {
    id: v15.b2Old,
    dishId: v15.dishB2,
    name: "みそ",
    quantity: 12,
    unit: "g",
    grams: 1,
    position: 0,
    source: { foodNumber: "17045" },
    nutrients: { energy_kcal: 1.82 },
  });
  correctDish(v15.dishB, { name: "鯖の塩焼き" });
  insertEstimation(
    "estimation-b-renamed",
    { dishId: v15.dishB },
    { startedAt: 3000, end: "estimated" },
  );
  applyEstimation(v15.dishB, "estimation-b-renamed", { quantity: 1.2, unit: "皿" });
  for (const ingredient of [
    {
      id: v15.b2,
      name: "鯖",
      quantity: 90,
      source: { foodNumber: "10154" },
      nutrients: { energy_kcal: 2.11, fat_g: 0.168 },
    },
    { id: v15.b3, name: "大根おろし", quantity: 30, source: "estimated" as const, nutrients: {} },
  ].map((reestimated, position) => ({
    ...reestimated,
    dishId: v15.dishB,
    unit: "g",
    grams: 1,
    position,
  }))) {
    insertEstimatedIngredient("estimation-b-renamed", ingredient);
  }
  correctDish(v15.dishB2, { name: "豚汁" });
  insertEstimation(
    "estimation-b2-renamed",
    { dishId: v15.dishB2 },
    { startedAt: 3000, end: "abandoned" },
  );
  applyEstimation(v15.dishB2, "estimation-b2-renamed");
};

const seedCopyOfCorrectedDish = (seeder: Version15Seeder, ingredientsOfA: SeededIngredient[]) => {
  const {
    insertMeal,
    insertDish,
    insertCopiedIngredient,
    copyDish,
    correctDish,
    correctIngredient,
  } = seeder;
  insertMeal(v15.mealC, "usual_dish");
  insertDish(v15.dishC, v15.mealC, "親子丼", 0);
  copyDish(
    `create-${v15.mealC}`,
    { dishId: v15.dishC, sourceDishId: v15.dishA },
    { quantity: 1.5, unit: "杯", source: "corrected" },
  );
  for (const [index, quantitySource] of ["estimated", "corrected", "estimated"].entries()) {
    const source = ingredientsOfA[index];
    if (source === undefined) {
      throw new Error("A の材料が足りない");
    }
    const copiedId = [v15.c1, v15.c2, v15.c3][index] ?? "";
    insertCopiedIngredient(
      { sourceIngredientId: source.id, quantitySource },
      {
        ...source,
        id: copiedId,
        dishId: v15.dishC,
        quantity: [300, 2, 3][index] ?? 0,
      },
    );
  }
  correctDish(v15.dishC, {
    quantity: {
      value: 2,
      proportions: { [v15.c1]: 400, [v15.c2]: 2.5, [v15.c3]: 4 },
      copied: true,
    },
  });
  correctIngredient(v15.c1, 350);
};

const seedReestimatedCopies = (seeder: Version15Seeder, ingredientsOfA: SeededIngredient[]) => {
  const {
    insertMeal,
    insertEstimation,
    insertDish,
    applyEstimation,
    insertEstimatedIngredient,
    insertCopiedIngredient,
    copyDish,
    correctDish,
  } = seeder;
  insertMeal(v15.mealD, "usual_dish");
  insertDish(v15.dishD, v15.mealD, "鯖の塩焼き", 0);
  insertDish(v15.dishDPrime, v15.mealD, "親子丼", 1);
  copyDish(
    `create-${v15.mealD}`,
    { dishId: v15.dishD, sourceDishId: v15.dishB },
    { quantity: 1.2, unit: "皿", source: "estimated" },
  );
  copyDish(
    `create-${v15.mealD}`,
    { dishId: v15.dishDPrime, sourceDishId: v15.dishA },
    { quantity: 1.5, unit: "杯", source: "corrected" },
  );
  insertCopiedIngredient(
    { sourceIngredientId: v15.b2, quantitySource: "estimated" },
    {
      id: v15.d1,
      dishId: v15.dishD,
      name: "鯖",
      quantity: 90,
      unit: "g",
      grams: 1,
      position: 0,
      source: { foodNumber: "10154" },
      nutrients: { energy_kcal: 2.11, fat_g: 0.168 },
    },
  );
  insertCopiedIngredient(
    { sourceIngredientId: v15.b3, quantitySource: "estimated" },
    {
      id: v15.d2,
      dishId: v15.dishD,
      name: "大根おろし",
      quantity: 30,
      unit: "g",
      grams: 1,
      position: 1,
      source: "estimated",
      nutrients: {},
    },
  );
  for (const [index, quantitySource] of ["estimated", "corrected", "estimated"].entries()) {
    const source = ingredientsOfA[index];
    if (source === undefined) {
      throw new Error("A の材料が足りない");
    }
    insertCopiedIngredient(
      { sourceIngredientId: source.id, quantitySource },
      {
        ...source,
        id: [v15.dPrime1, v15.dPrime2, v15.dPrime3][index] ?? "",
        dishId: v15.dishDPrime,
        quantity: [300, 2, 3][index] ?? 0,
      },
    );
  }
  correctDish(v15.dishD, { name: "鯖の味噌煮" });
  insertEstimation(
    "estimation-d-renamed",
    { dishId: v15.dishD },
    { startedAt: 5000, end: "estimated" },
  );
  applyEstimation(v15.dishD, "estimation-d-renamed", { quantity: 1, unit: "皿" });
  insertEstimatedIngredient("estimation-d-renamed", {
    id: v15.d3,
    dishId: v15.dishD,
    name: "鯖の味噌煮",
    quantity: 150,
    unit: "g",
    grams: 1,
    position: 0,
    source: "estimated",
    nutrients: { energy_kcal: 2.1 },
  });
  correctDish(v15.dishDPrime, { name: "他人丼" });
  insertEstimation(
    "estimation-d-prime-renamed",
    { dishId: v15.dishDPrime },
    { startedAt: 5000, end: "estimated" },
  );
  applyEstimation(v15.dishDPrime, "estimation-d-prime-renamed");
  insertEstimatedIngredient("estimation-d-prime-renamed", {
    id: v15.dPrime4,
    dishId: v15.dishDPrime,
    name: "他人丼",
    quantity: 1,
    unit: "杯",
    grams: 450,
    position: 0,
    source: "estimated",
    nutrients: { energy_kcal: 1.6 },
  });
};

const seedCopyOfGoneDishWithoutQuantity = (seeder: Version15Seeder) => {
  const { insertMeal, insertDish, insertCopiedIngredient, copyDish } = seeder;
  insertMeal(v15.mealE, "usual_dish");
  insertDish(v15.dishE, v15.mealE, "サラダ", 0);
  copyDish(`create-${v15.mealE}`, { dishId: v15.dishE, sourceDishId: v15.goneSourceDish });
  insertCopiedIngredient(
    { sourceIngredientId: v15.goneSourceIngredient, quantitySource: "estimated" },
    {
      id: v15.e1,
      dishId: v15.dishE,
      name: "レタス",
      quantity: 40,
      unit: "g",
      grams: 1,
      position: 0,
      source: { foodNumber: "06312" },
      nutrients: { energy_kcal: 0.11 },
    },
  );
};

const seedDeletedRecords = (seeder: Version15Seeder) => {
  const { insertReceipt, markDeleted } = seeder;
  for (const [mealId, dishId, ingredientId] of [
    [v15.mealGone, v15.dishGone, v15.ingredientGone],
    [v15.mealGoneCopy, v15.dishGoneCopy, v15.ingredientGoneCopy],
  ] as const) {
    insertReceipt(`create-${mealId}`, { kind: "create", recordType: "meal", recordId: mealId });
    const receiptId = `delete-${mealId}`;
    insertReceipt(receiptId, { kind: "delete", recordType: "meal", recordId: mealId });
    markDeleted(receiptId, { dishIds: [dishId], ingredientIds: [ingredientId] });
  }
  const rejectedReceiptId = `create-${v15.mealRejected}`;
  insertReceipt(
    rejectedReceiptId,
    { kind: "create", recordType: "meal", recordId: v15.mealRejected },
    "source_changed",
  );
  markDeleted(rejectedReceiptId, {
    dishIds: [v15.dishRejected],
    ingredientIds: [v15.ingredientRejected],
  });
};

const seedVersion15DishRows = (sql: Sql) => {
  const seeder = createVersion15Seeder(sql);
  const ingredientsOfA = seedEstimatedDish(seeder);
  seedReestimatedDishes(seeder);
  seedCopyOfCorrectedDish(seeder, ingredientsOfA);
  seedReestimatedCopies(seeder, ingredientsOfA);
  seedCopyOfGoneDishWithoutQuantity(seeder);
  seedDeletedRecords(seeder);
};

describe("Durable Object の移行の版 16（材料を1つの表にし、作られた経路を別の表に持つ）", () => {
  describe("版 15 までの形の、推定した料理・推定し直した料理・写した料理・消した記録があるとき", () => {
    let account: DurableObjectStub;
    beforeEach(async () => {
      account = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      await runInDurableObject(account, async (_, state) => {
        await state.storage.deleteAll();
        applyDurableObjectMigrations(
          state.storage,
          durableObjectMigrations.filter(({ version }) => version <= 15),
        );
        seedVersion15DishRows(state.storage.sql);
        applyDurableObjectMigrations(state.storage, durableObjectMigrations);
      });
    });

    test("料理の名前・量・量の出どころ・版が、写した料理と推定し直した料理を含めて今の値のままであること", async () => {
      const dishes = await runInDurableObject(account, (_, state) => {
        const store = createDishStore(drizzle(state.storage));
        return v15Dishes.map((id) => store.find(id));
      });
      expect(dishes).toEqual([
        {
          id: v15.dishA,
          mealId: v15.mealA,
          name: "親子丼",
          positionInMeal: 0,
          quantity: { value: 1.5, unit: "杯", source: "corrected" },
          version: 3,
        },
        {
          id: v15.dishB,
          mealId: v15.mealB,
          name: "鯖の塩焼き",
          positionInMeal: 0,
          quantity: { value: 1.2, unit: "皿", source: "estimated" },
          version: 3,
        },
        {
          id: v15.dishB2,
          mealId: v15.mealB,
          name: "豚汁",
          positionInMeal: 1,
          quantity: { value: 1, unit: "杯", source: "estimated" },
          version: 3,
        },
        {
          id: v15.dishC,
          mealId: v15.mealC,
          name: "親子丼",
          positionInMeal: 0,
          quantity: { value: 2, unit: "杯", source: "corrected" },
          version: 3,
        },
        {
          id: v15.dishD,
          mealId: v15.mealD,
          name: "鯖の味噌煮",
          positionInMeal: 0,
          quantity: { value: 1, unit: "皿", source: "estimated" },
          version: 3,
        },
        {
          id: v15.dishDPrime,
          mealId: v15.mealD,
          name: "他人丼",
          positionInMeal: 1,
          quantity: { value: 1.5, unit: "杯", source: "corrected" },
          version: 3,
        },
        {
          id: v15.dishE,
          mealId: v15.mealE,
          name: "サラダ",
          positionInMeal: 0,
          quantity: undefined,
          version: 1,
        },
        undefined,
        undefined,
        undefined,
      ]);
    });

    test("今の材料の値が、量の直しと比例と量の出どころを含めて今の値のままで、代わった材料と消した材料は読めないこと", async () => {
      const ingredients = await runInDurableObject(account, (_, state) => {
        const store = createIngredientStore(drizzle(state.storage));
        return Object.fromEntries(v15Ingredients.map((id) => [id, store.find(id)]));
      });
      expect(ingredients).toEqual({
        [v15.a1]: {
          ...v15CopyInvariantValuesOfA.rice,
          id: v15.a1,
          dishId: v15.dishA,
          quantity: 300,
          quantitySource: "estimated",
          addedByUser: false,
        },
        [v15.a2]: {
          ...v15CopyInvariantValuesOfA.topping,
          id: v15.a2,
          dishId: v15.dishA,
          quantity: 2,
          quantitySource: "corrected",
          addedByUser: false,
        },
        [v15.a3]: {
          ...v15CopyInvariantValuesOfA.garnish,
          id: v15.a3,
          dishId: v15.dishA,
          quantity: 3,
          quantitySource: "estimated",
          addedByUser: false,
        },
        [v15.b1]: undefined,
        [v15.b2]: {
          id: v15.b2,
          dishId: v15.dishB,
          name: "鯖",
          quantity: 90,
          quantitySource: "estimated",
          addedByUser: false,
          unit: "g",
          edibleGramsPerUnit: 1,
          positionInDish: 0,
          nutrientSource: { type: "food_composition", foodNumber: "10154" },
          nutrients: { energy_kcal: 2.11, fat_g: 0.168 },
        },
        [v15.b3]: {
          id: v15.b3,
          dishId: v15.dishB,
          name: "大根おろし",
          quantity: 30,
          quantitySource: "estimated",
          addedByUser: false,
          unit: "g",
          edibleGramsPerUnit: 1,
          positionInDish: 1,
          nutrientSource: { type: "estimated" },
          nutrients: {},
        },
        [v15.b2Old]: undefined,
        [v15.c1]: {
          ...v15CopyInvariantValuesOfA.rice,
          id: v15.c1,
          dishId: v15.dishC,
          quantity: 350,
          quantitySource: "corrected",
          addedByUser: false,
        },
        [v15.c2]: {
          ...v15CopyInvariantValuesOfA.topping,
          id: v15.c2,
          dishId: v15.dishC,
          quantity: 2.5,
          quantitySource: "corrected",
          addedByUser: false,
        },
        [v15.c3]: {
          ...v15CopyInvariantValuesOfA.garnish,
          id: v15.c3,
          dishId: v15.dishC,
          quantity: 4,
          quantitySource: "estimated",
          addedByUser: false,
        },
        [v15.d1]: undefined,
        [v15.d2]: undefined,
        [v15.d3]: {
          id: v15.d3,
          dishId: v15.dishD,
          name: "鯖の味噌煮",
          quantity: 150,
          quantitySource: "estimated",
          addedByUser: false,
          unit: "g",
          edibleGramsPerUnit: 1,
          positionInDish: 0,
          nutrientSource: { type: "estimated" },
          nutrients: { energy_kcal: 2.1 },
        },
        [v15.dPrime1]: undefined,
        [v15.dPrime2]: undefined,
        [v15.dPrime3]: undefined,
        [v15.dPrime4]: {
          id: v15.dPrime4,
          dishId: v15.dishDPrime,
          name: "他人丼",
          quantity: 1,
          quantitySource: "estimated",
          addedByUser: false,
          unit: "杯",
          edibleGramsPerUnit: 450,
          positionInDish: 0,
          nutrientSource: { type: "estimated" },
          nutrients: { energy_kcal: 1.6 },
        },
        [v15.e1]: {
          id: v15.e1,
          dishId: v15.dishE,
          name: "レタス",
          quantity: 40,
          quantitySource: "estimated",
          addedByUser: false,
          unit: "g",
          edibleGramsPerUnit: 1,
          positionInDish: 0,
          nutrientSource: { type: "food_composition", foodNumber: "06312" },
          nutrients: { energy_kcal: 0.11 },
        },
        [v15.ingredientGone]: undefined,
        [v15.ingredientGoneCopy]: undefined,
        [v15.ingredientRejected]: undefined,
      });
    });

    test("料理の今の材料と、料理・食事の材料の ID が今のままであること", async () => {
      const ids = await runInDurableObject(account, (_, state) => {
        const store = createIngredientStore(drizzle(state.storage));
        return {
          current: v15Dishes.map((id) => store.findCurrentIdsOfDish(id)),
          ofDish: v15Dishes.map((id) => store.findIdsOfDish(id).toSorted()),
          ofMeal: v15Meals.map((id) => store.findIdsOfMeal(id).toSorted()),
        };
      });
      expect(ids).toEqual({
        current: [
          [v15.a1, v15.a2, v15.a3],
          [v15.b2, v15.b3],
          [],
          [v15.c1, v15.c2, v15.c3],
          [v15.d3],
          [v15.dPrime4],
          [v15.e1],
          [],
          [],
          [],
        ],
        ofDish: [
          [v15.a1, v15.a2, v15.a3],
          [v15.b1, v15.b2, v15.b3],
          [v15.b2Old],
          [v15.c1, v15.c2, v15.c3],
          [v15.d1, v15.d2, v15.d3],
          [v15.dPrime1, v15.dPrime2, v15.dPrime3, v15.dPrime4],
          [v15.e1],
          [],
          [],
          [],
        ],
        ofMeal: [
          [v15.a1, v15.a2, v15.a3],
          [v15.b1, v15.b2, v15.b3, v15.b2Old],
          [v15.c1, v15.c2, v15.c3],
          [v15.d1, v15.d2, v15.d3, v15.dPrime1, v15.dPrime2, v15.dPrime3, v15.dPrime4],
          [v15.e1],
          [],
          [],
          [],
        ],
      });
    });

    test("代わった材料と、削除の印のある材料の見分けが今のままであること", async () => {
      const marks = await runInDurableObject(account, (_, state) => {
        const store = createIngredientStore(drizzle(state.storage));
        return {
          replaced: v15Ingredients.filter((id) => store.isReplaced(id)),
          deleted: v15Ingredients.filter((id) => store.hasDeletion(id)),
        };
      });
      const replaced = [v15.b1, v15.b2Old, v15.d1, v15.d2, v15.dPrime1, v15.dPrime2, v15.dPrime3];
      expect(marks).toEqual({
        replaced,
        deleted: [...replaced, v15.ingredientGone, v15.ingredientGoneCopy, v15.ingredientRejected],
      });
    });

    test("外部キーの違反が無いこと", async () => {
      const violations = await runInAccount(account, (sql) =>
        sql.exec("PRAGMA foreign_key_check").toArray(),
      );
      expect(violations).toEqual([]);
    });

    test("写しの表と、写した材料だけの表が残らないこと", async () => {
      const tables = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT name FROM sqlite_schema WHERE type = 'table' AND (name LIKE 'migration\\_%' ESCAPE '\\' OR name IN ('food_composition_copied_ingredients', 'nutrition_label_copied_ingredients', 'copied_ingredient_nutrients', 'dish_quantity_correction_copied_ingredients'))",
          )
          .toArray(),
      );
      expect(tables).toEqual([]);
    });

    test("材料と、栄養・出どころ・比例の行が、推定の分と写しの分を合わせた数であること", async () => {
      const counts = await runInAccount(account, (sql) =>
        Object.fromEntries(
          [
            "ingredients",
            "estimated_ingredients",
            "copied_ingredients",
            "ingredient_nutrients",
            "food_composition_ingredients",
            "nutrition_label_ingredients",
            "dish_quantity_correction_ingredients",
          ].map((table) => [
            table,
            sql.exec<{ total: number }>(`SELECT count(*) AS total FROM ${table}`).one().total,
          ]),
        ),
      );
      expect(counts).toEqual({
        ingredients: 9 + 9,
        estimated_ingredients: 9,
        copied_ingredients: 9,
        ingredient_nutrients: 11 + 13,
        food_composition_ingredients: 4 + 4,
        nutrition_label_ingredients: 1 + 2,
        dish_quantity_correction_ingredients: 3 + 3,
      });
    });

    test("どの材料にも作られた経路の行がちょうど1つあり、経路の行の料理が材料の料理と同じであること", async () => {
      const mismatches = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT i.id FROM ingredients AS i LEFT JOIN estimated_ingredients AS e ON e.ingredient_id = i.id LEFT JOIN copied_ingredients AS c ON c.ingredient_id = i.id WHERE (e.ingredient_id IS NULL) = (c.ingredient_id IS NULL) OR coalesce(e.dish_id, c.dish_id) <> i.dish_id",
          )
          .toArray(),
      );
      expect(mismatches).toEqual([]);
    });

    test("材料と作られた経路の表の索引ができ、作り直す前の材料の索引が残らないこと", async () => {
      const indexes = await runInAccount(account, (sql) =>
        sql
          .exec(
            "SELECT name, tbl_name FROM sqlite_schema WHERE type = 'index' AND name IN ('ingredients_application', 'ingredients_dish_id', 'estimated_ingredients_application', 'copied_ingredients_dish_id', 'ingredient_nutrients_nutrient', 'copied_ingredient_nutrients_nutrient', 'dish_quantity_correction_ingredients_ingredient_id', 'dish_quantity_correction_copied_ingredients_copied_ingredient_id') ORDER BY name",
          )
          .toArray(),
      );
      expect(indexes).toEqual([
        { name: "copied_ingredients_dish_id", tbl_name: "copied_ingredients" },
        {
          name: "dish_quantity_correction_ingredients_ingredient_id",
          tbl_name: "dish_quantity_correction_ingredients",
        },
        { name: "estimated_ingredients_application", tbl_name: "estimated_ingredients" },
        { name: "ingredient_nutrients_nutrient", tbl_name: "ingredient_nutrients" },
        { name: "ingredients_dish_id", tbl_name: "ingredients" },
      ]);
    });

    test("移行のあとは、材料の残る推定の料理も写しの料理も消せないこと", async () => {
      await expect(deleteDishRow(account, v15.dishA)).rejects.toThrow(/FOREIGN KEY/);
      await expect(deleteDishRow(account, v15.dishC)).rejects.toThrow(/FOREIGN KEY/);
    });

    test("移行のあとは、写しの料理を料理を消す順で消すと、写しと材料にかかわる行が残らないこと", async () => {
      const leftovers = await runInDurableObject(account, (_, state) => {
        const db = drizzle(state.storage);
        const dish = createDishStore(db);
        const ingredient = createIngredientStore(db);
        const ingredientIds = ingredient.findIdsOfDish(v15.dishC);
        ingredient.removeCorrections(ingredientIds);
        dish.removeCorrections([v15.dishC]);
        ingredient.remove(ingredientIds);
        dish.remove([v15.dishC]);
        const { sql } = state.storage;
        const countOf = (table: string, column: string, ids: readonly string[]) =>
          sql
            .exec<{ total: number }>(
              `SELECT count(*) AS total FROM ${table} WHERE ${column} IN (${ids.map(() => "?").join(", ")})`,
              ...ids,
            )
            .one().total;
        const copiedIds = [v15.c1, v15.c2, v15.c3];
        return {
          dishCopies: countOf("dish_copies", "dish_id", [v15.dishC]),
          dishCopyQuantities: countOf("dish_copy_quantities", "dish_id", [v15.dishC]),
          ingredients: countOf("ingredients", "id", copiedIds),
          copiedIngredients: countOf("copied_ingredients", "ingredient_id", copiedIds),
          nutrients: countOf("ingredient_nutrients", "ingredient_id", copiedIds),
          foodComposition: countOf("food_composition_ingredients", "ingredient_id", copiedIds),
          nutritionLabel: countOf("nutrition_label_ingredients", "ingredient_id", copiedIds),
          proportions: countOf("dish_quantity_correction_ingredients", "ingredient_id", copiedIds),
          violations: sql.exec("PRAGMA foreign_key_check").toArray(),
        };
      });
      expect(leftovers).toEqual({
        dishCopies: 0,
        dishCopyQuantities: 0,
        ingredients: 0,
        copiedIngredients: 0,
        nutrients: 0,
        foodComposition: 0,
        nutritionLabel: 0,
        proportions: 0,
        violations: [],
      });
    });
  });
});
