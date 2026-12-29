import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { UsageEvent } from "../../domain/usage-event";
import { createRecordKindStores } from "../../durable-object/create-record-kind-stores";
import { regularSubscriptionAccount } from "../../durable-object/testing/regular-subscription-account";
import { durableObjectTables } from "../../durable-object/durable-object-tables";
import { durableObjectFactory } from "../../durable-object/testing/durable-object-factory";
import type { EstimationWrites } from "../domain/estimation-writes";

const meal1 = generateRecordId();
const meal2 = generateRecordId();

// ドメイン層のテストは cloudflare:test を import できないので、ここに置く
type Seed = (factory: ReturnType<typeof durableObjectFactory>) => Promise<void>;
type Run = (writes: EstimationWrites) => void;

const writeInAccount = (seed: Seed, run: Run): Promise<RecordChangeTarget<string>[]> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
    await seed(durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables })));
    const changes: RecordChangeTarget<string>[] = [];
    createRecordKindStores(state.storage, regularSubscriptionAccount).writeEstimationEvents(
      (change) => {
        changes.push(change);
      },
      run,
    );
    return changes;
  });

type Ended = { event: UsageEvent; completions: unknown[]; abandonments: unknown[] };

const endInAccount = (seed: Seed, end: (writes: EstimationWrites) => UsageEvent): Promise<Ended> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
    await seed(durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables })));
    const event = createRecordKindStores(
      state.storage,
      regularSubscriptionAccount,
    ).writeEstimationEvents(() => undefined, end);
    const read = (query: string) => state.storage.sql.exec(query).toArray();
    return {
      event,
      completions: read("SELECT estimation_id, completed_at, result FROM estimation_completions"),
      abandonments: read("SELECT estimation_id, abandoned_at FROM estimation_abandonments"),
    };
  });

const writeTwoAttempts = (writes: EstimationWrites) => {
  const target = { type: "meal" as const, mealId: meal1 };
  writes.beginAttempt({
    id: "attempt-1",
    estimationId: "estimation-1",
    target,
    attemptedAt: startedAt,
  });
  writes.recordAttemptResult({
    attemptId: "attempt-1",
    target,
    endedAt: startedAt,
    conclusion: { result: "provider_error", errorType: "overloaded_error" },
  });
  writes.beginAttempt({
    id: "attempt-2",
    estimationId: "estimation-1",
    target,
    attemptedAt: startedAt,
  });
  writes.recordAttemptResult({
    attemptId: "attempt-2",
    target,
    endedAt: endedAt,
    conclusion: { result: "succeeded" },
  });
};

const seedWaitingSchedule = async (
  factory: ReturnType<typeof durableObjectFactory>,
  ids: { mealId: RecordId; scheduleId: string },
  meal: { entryMethod?: "written" } = {},
) => {
  await factory.meals.create({ id: ids.mealId, ...meal });
  await factory.estimationSchedules.create({ id: ids.scheduleId });
  await factory.mealEstimationSchedules.create({
    estimationScheduleId: ids.scheduleId,
    mealId: ids.mealId,
  });
};

const seedDeferredSchedule = async (factory: ReturnType<typeof durableObjectFactory>) => {
  await factory.meals.create({ id: meal1 });
  await factory.estimationSchedules.create({ id: "schedule-1", dueAt: startedAt });
  await factory.mealEstimationSchedules.create({
    estimationScheduleId: "schedule-1",
    mealId: meal1,
  });
  await factory.estimationDeferrals.create({ estimationScheduleId: "schedule-1" });
  await factory.estimationSchedules.create({
    id: "schedule-2",
    dueAt: nextDayStartsAt,
    countedOn: "2026-01-02",
  });
  await factory.mealEstimationSchedules.create({
    estimationScheduleId: "schedule-2",
    mealId: meal1,
  });
};

const seedStartedEstimation = async (
  factory: ReturnType<typeof durableObjectFactory>,
  meal: { entryMethod?: "written" } = {},
) => {
  await seedWaitingSchedule(factory, { mealId: meal1, scheduleId: "schedule-1" }, meal);
  await factory.estimations.create({ id: "estimation-1", estimationScheduleId: "schedule-1" });
};

const startedAt = new Date("2026-01-01T00:00:00Z");
const endedAt = new Date("2026-01-01T00:01:30Z");
const nextDayStartsAt = new Date("2026-01-01T15:00:00Z");

describe("推定の書き込みの口", () => {
  describe("予定が無い食事に予定を入れるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = async (factory) => {
        await factory.meals.create({ id: meal1 });
      };
      run = (writes) => {
        writes.scheduleMeal({
          id: "schedule-1",
          mealId: meal1,
          dueAt: startedAt,
          countedOn: "2026-01-01",
        });
      };
    });

    test("推定の状態の変更を足すこと（推定待ち → 推定中）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("待っている予定を翌日に見送るとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = (factory) => seedWaitingSchedule(factory, { mealId: meal1, scheduleId: "schedule-1" });
      run = (writes) => {
        writes.deferToNextDay({
          scheduleId: "schedule-1",
          target: { type: "meal", mealId: meal1 },
          deferredAt: startedAt,
          nextSchedule: { id: "schedule-2", dueAt: nextDayStartsAt, countedOn: "2026-01-02" },
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 翌日に推定）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("見送ったあとの予定から推定を始めるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedDeferredSchedule;
      run = (writes) => {
        writes.beginEstimation({
          id: "estimation-1",
          scheduleId: "schedule-2",
          target: { type: "meal", mealId: meal1 },
          startedAt: nextDayStartsAt,
        });
      };
    });

    test("推定の状態の変更を足すこと（翌日に推定 → 推定中）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("見送っていない予定から推定を始めるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = (factory) => seedWaitingSchedule(factory, { mealId: meal1, scheduleId: "schedule-1" });
      run = (writes) => {
        writes.beginEstimation({
          id: "estimation-1",
          scheduleId: "schedule-1",
          target: { type: "meal", mealId: meal1 },
          startedAt,
        });
        writes.beginAttempt({
          id: "attempt-1",
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          attemptedAt: startedAt,
        });
      };
    });

    test("推定の状態の変更を足さないこと（推定中のまま）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([]);
    });
  });

  describe("はじめの試みが失敗したとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedStartedEstimation;
      run = (writes) => {
        writes.beginAttempt({
          id: "attempt-1",
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          attemptedAt: startedAt,
        });
        writes.recordAttemptResult({
          attemptId: "attempt-1",
          target: { type: "meal", mealId: meal1 },
          endedAt,
          conclusion: { result: "timed_out" },
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 推定し直している）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("途中で止まった試みのあとに、次の試みを始めるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedStartedEstimation;
      run = (writes) => {
        writes.beginAttempt({
          id: "attempt-1",
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          attemptedAt: startedAt,
        });
        writes.beginAttempt({
          id: "attempt-2",
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          attemptedAt: endedAt,
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 推定し直している）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("推定を推定済みで終えるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedStartedEstimation;
      run = (writes) => {
        writes.complete({
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          completedAt: startedAt,
          dishCount: 1,
          ingredients: [],
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 推定済み）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("推定を料理なしで終えるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedStartedEstimation;
      run = (writes) => {
        writes.complete({
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          completedAt: startedAt,
          dishCount: 0,
          ingredients: [],
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 料理なし）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("推定をあきらめるとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = seedStartedEstimation;
      run = (writes) => {
        writes.abandon({
          estimationId: "estimation-1",
          target: { type: "meal", mealId: meal1 },
          abandonedAt: startedAt,
        });
      };
    });

    test("推定の状態の変更を足すこと（推定中 → 推定できなかった）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
      ]);
    });
  });

  describe("推定を終えるとき", () => {
    describe("食事の推定を、料理を見つけて完了するとき", () => {
      let ended: Ended;
      beforeEach(async () => {
        ended = await endInAccount(seedStartedEstimation, (writes) => {
          writeTwoAttempts(writes);
          return writes.complete({
            estimationId: "estimation-1",
            target: { type: "meal", mealId: meal1 },
            completedAt: endedAt,
            dishCount: 2,
            ingredients: [
              { nutrientSource: { type: "nutrition_label", labelBasisGrams: 100 } },
              { nutrientSource: { type: "food_composition", foodNumber: "01088" } },
              { nutrientSource: { type: "estimated" } },
              { nutrientSource: { type: "estimated" } },
            ],
          });
        });
      });

      test("推定できたで完了の行を書くこと", () => {
        expect(ended.completions).toEqual([
          { estimation_id: "estimation-1", completed_at: endedAt.getTime(), result: "estimated" },
        ]);
      });

      test("推定できたの出来事を、試みと料理と材料の数えで返すこと", () => {
        expect(ended.event).toEqual({
          name: "estimation_ended",
          trigger: "photo",
          finalStatus: "estimated",
          retryCount: 1,
          dishCount: 2,
          ingredientCount: 4,
          nutritionLabelIngredientCount: 1,
          shopPublishedIngredientCount: 0,
          foodCompositionIngredientCount: 1,
          estimatedIngredientCount: 2,
          secondsFromReceivedToEnded: 90,
          providerErrorTypes: ["overloaded_error"],
        });
      });
    });

    describe("食事の推定を、料理を見つけずに完了するとき", () => {
      let ended: Ended;
      beforeEach(async () => {
        ended = await endInAccount(seedStartedEstimation, (writes) =>
          writes.complete({
            estimationId: "estimation-1",
            target: { type: "meal", mealId: meal1 },
            completedAt: endedAt,
            dishCount: 0,
            ingredients: [],
          }),
        );
      });

      test("料理なしで完了の行を書くこと", () => {
        expect(ended.completions).toEqual([
          { estimation_id: "estimation-1", completed_at: endedAt.getTime(), result: "no_dishes" },
        ]);
      });

      test("料理なしの出来事を返すこと", () => {
        expect(ended.event).toMatchObject({
          name: "estimation_ended",
          finalStatus: "no_dishes",
          dishCount: 0,
          ingredientCount: 0,
        });
      });
    });

    describe("食事の推定を諦めるとき", () => {
      let ended: Ended;
      beforeEach(async () => {
        ended = await endInAccount(seedStartedEstimation, (writes) => {
          writeTwoAttempts(writes);
          return writes.abandon({
            estimationId: "estimation-1",
            target: { type: "meal", mealId: meal1 },
            abandonedAt: endedAt,
          });
        });
      });

      test("断念の行を書き、完了の行を書かないこと", () => {
        expect({ completions: ended.completions, abandonments: ended.abandonments }).toEqual({
          completions: [],
          abandonments: [{ estimation_id: "estimation-1", abandoned_at: endedAt.getTime() }],
        });
      });

      test("推定できなかったの出来事を、料理と材料を数えずに返すこと", () => {
        expect(ended.event).toEqual({
          name: "estimation_ended",
          trigger: "photo",
          finalStatus: "failed",
          retryCount: 1,
          dishCount: 0,
          ingredientCount: 0,
          nutritionLabelIngredientCount: 0,
          shopPublishedIngredientCount: 0,
          foodCompositionIngredientCount: 0,
          estimatedIngredientCount: 0,
          secondsFromReceivedToEnded: 90,
          providerErrorTypes: ["overloaded_error"],
        });
      });
    });

    describe("文章の食事の推定を終えるとき", () => {
      let ended: Ended;
      beforeEach(async () => {
        ended = await endInAccount(
          async (factory) => {
            const sentTextId = generateRecordId();
            await factory.sentTexts.create({ id: sentTextId });
            await seedStartedEstimation(factory, { entryMethod: "written" });
            await factory.sentTextMeals.create({ mealId: meal1, sentTextId });
          },
          (writes) =>
            writes.abandon({
              estimationId: "estimation-1",
              target: { type: "meal", mealId: meal1 },
              abandonedAt: endedAt,
            }),
        );
      });

      test("きっかけを文章にした出来事を返すこと", () => {
        expect(ended.event).toMatchObject({ name: "estimation_ended", trigger: "text" });
      });
    });
  });

  describe("1つの関数で、状態の変わらない食事と変わる食事に書くとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = async (factory) => {
        await seedWaitingSchedule(factory, { mealId: meal1, scheduleId: "schedule-1" });
        await seedWaitingSchedule(factory, { mealId: meal2, scheduleId: "schedule-2" });
      };
      run = (writes) => {
        writes.beginEstimation({
          id: "estimation-1",
          scheduleId: "schedule-1",
          target: { type: "meal", mealId: meal1 },
          startedAt,
        });
        writes.deferToNextDay({
          scheduleId: "schedule-2",
          target: { type: "meal", mealId: meal2 },
          deferredAt: startedAt,
          nextSchedule: { id: "schedule-3", dueAt: nextDayStartsAt, countedOn: "2026-01-02" },
        });
      };
    });

    test("状態の変わった食事の分だけ、推定の状態の変更を足すこと", async () => {
      expect(await writeInAccount(seed, run)).toEqual([
        { recordType: "meal_estimation_status", recordId: meal2 },
      ]);
    });
  });

  describe("1つの関数で同じ食事に2回書いて、元の状態に戻るとき", () => {
    let seed: Seed;
    let run: Run;
    beforeEach(() => {
      seed = (factory) => seedWaitingSchedule(factory, { mealId: meal1, scheduleId: "schedule-1" });
      run = (writes) => {
        writes.deferToNextDay({
          scheduleId: "schedule-1",
          target: { type: "meal", mealId: meal1 },
          deferredAt: startedAt,
          nextSchedule: { id: "schedule-2", dueAt: nextDayStartsAt, countedOn: "2026-01-02" },
        });
        writes.beginEstimation({
          id: "estimation-1",
          scheduleId: "schedule-2",
          target: { type: "meal", mealId: meal1 },
          startedAt: nextDayStartsAt,
        });
      };
    });

    test("推定の状態の変更を足さないこと（推定中 → 翌日に推定 → 推定中）", async () => {
      expect(await writeInAccount(seed, run)).toEqual([]);
    });
  });

  describe("文章の食事の推定", () => {
    let sentText: RecordId;
    let createdEatenAt: Date;
    let estimatedEatenAt: Date;
    beforeEach(() => {
      sentText = generateRecordId();
      createdEatenAt = new Date("2026-01-01T00:00:00Z");
      estimatedEatenAt = new Date("2025-12-31T10:00:00Z");
    });

    const seedWrittenMeals: Seed = async (factory) => {
      await factory.sentTexts.create({ id: sentText });
      for (const mealId of [meal1, meal2]) {
        await factory.meals.create({ id: mealId, eatenAt: createdEatenAt, entryMethod: "written" });
        await factory.sentTextMeals.create({ mealId, sentTextId: sentText });
      }
      await factory.estimationSchedules.create({ id: "schedule-1" });
      await factory.mealEstimationSchedules.create({
        estimationScheduleId: "schedule-1",
        mealId: meal1,
      });
      await factory.estimations.create({ id: "estimation-1", estimationScheduleId: "schedule-1" });
    };

    const writeAndReadEatenAts = (seed: Seed, run: Run) =>
      runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
        await seed(durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables })));
        const stores = createRecordKindStores(state.storage, regularSubscriptionAccount);
        stores.writeEstimationEvents(() => undefined, run);
        return [meal1, meal2].map((mealId) => stores.meal.find(mealId)?.eatenAt);
      });

    test("時刻を決めるのは、推定の予定のつなぎの食事だけであること", async () => {
      expect(
        await writeAndReadEatenAts(seedWrittenMeals, (writes) => {
          writes.estimateMealEatenAt({ estimationId: "estimation-1", eatenAt: estimatedEatenAt });
        }),
      ).toEqual([estimatedEatenAt, createdEatenAt]);
    });

    test("1つの推定が同じ食事の時刻を二度は決めないこと", async () => {
      await expect(
        writeAndReadEatenAts(seedWrittenMeals, (writes) => {
          writes.estimateMealEatenAt({ estimationId: "estimation-1", eatenAt: estimatedEatenAt });
          writes.estimateMealEatenAt({ estimationId: "estimation-1", eatenAt: createdEatenAt });
        }),
      ).rejects.toThrow(/UNIQUE constraint failed: meal_eaten_at_estimations/);
    });

    test("食事の予定のつなぎが無い推定は、時刻を決められないこと", async () => {
      await expect(
        writeAndReadEatenAts(
          async (factory) => {
            await seedWrittenMeals(factory);
            await factory.estimations.create({ id: "estimation-2" });
          },
          (writes) => {
            writes.estimateMealEatenAt({ estimationId: "estimation-2", eatenAt: estimatedEatenAt });
          },
        ),
      ).rejects.toThrow(/食事の予定から始まった推定でない/);
    });

    test("推定を完了して2つめ以降の食事を作ると、どちらの食事にも推定の状態の変更を足すこと", async () => {
      expect(
        await writeInAccount(seedWrittenMeals, (writes) => {
          writes.complete({
            estimationId: "estimation-1",
            target: { type: "meal", mealId: meal1 },
            completedAt: startedAt,
            dishCount: 1,
            ingredients: [],
          });
          writes.recordCreatedMeal({ mealId: meal2, estimationId: "estimation-1" });
        }),
      ).toEqual([
        { recordType: "meal_estimation_status", recordId: meal1 },
        { recordType: "meal_estimation_status", recordId: meal2 },
      ]);
    });
  });
});
