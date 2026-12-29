import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { computeStartOfWeek } from "../../domain/compute-start-of-week";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { durableObjectTables } from "../../durable-object/durable-object-tables";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { durableObjectFactory } from "../../durable-object/testing/durable-object-factory";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { postGoalSetup } from "../../http/goal-setup-routes/testing/post-goal-setup";
import { recordDailyWeights } from "../../http/goal-setup-routes/testing/record-daily-weights";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { createDishWrite } from "../../dish/http/testing/create-dish-write";
import { recordMealEnergies } from "./testing/record-meal-energies";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import { daysFrom } from "../testing/days-from";

describe("見直せる週を書く要求", () => {
  let accountId: string;
  let sessionToken: string;
  let goalId: RecordId;
  let firstMonday: string;
  let readReviewedEstimates: () => Promise<Record<string, unknown>[]>;
  let readReviewedDailyGuides: () => Promise<Record<string, unknown>[]>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId(), {
      timeZone: "Asia/Tokyo",
    }));
    useFakeClock(Date.now() + millisecondsPerDay);
    const goalStartedOn = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
    firstMonday = addDays(computeStartOfWeek(goalStartedOn), 7);
    goalId = generateRecordId();
    await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
      await factory.goals.create({ id: goalId, startedOn: goalStartedOn });
      const estimate = await factory.expenditureEstimates.create({
        effectiveOn: goalStartedOn,
        expenditureKcal: 2400,
      });
      await factory.initialExpenditureEstimates.create({
        expenditureEstimateId: estimate.id,
        source: "back_calculated",
      });
      await factory.dailyGuides.create({
        goalId,
        expenditureEstimateId: estimate.id,
        effectiveOn: goalStartedOn,
        energyKcal: 2400,
        proteinG: 110,
        fatG: 65,
        carbohydrateG: 345,
      });
    });
    readReviewedEstimates = () =>
      readRows(
        accountId,
        "SELECT e.effective_on, e.expenditure_kcal, e.estimated_at, r.deviation_direction, w.reviewed_at FROM reviewed_expenditure_estimates r JOIN expenditure_estimates e ON e.id = r.expenditure_estimate_id JOIN weekly_reviews w ON w.id = r.weekly_review_id ORDER BY e.effective_on",
      );
    readReviewedDailyGuides = () =>
      readRows(
        accountId,
        "SELECT g.goal_id, g.effective_on, g.energy_kcal, g.protein_g, g.fat_g, g.carbohydrate_g, r.main_reason FROM reviewed_daily_guides r JOIN daily_guides g ON g.id = r.daily_guide_id ORDER BY g.effective_on",
      );
  });

  const recordFirstWeek = async () => {
    vi.setSystemTime(Date.parse(`${firstMonday}T00:00:00Z`));
    await recordDailyWeights(sessionToken, daysFrom(addDays(firstMonday, -21), 21), 70);
    await recordMealEnergies(accountId, daysFrom(addDays(firstMonday, -7), 7), 2200);
  };

  describe("見直せる週の月曜 0:00 を過ぎて取りに行ったとき", () => {
    let pulled: PullResult;
    beforeEach(async () => {
      await recordFirstWeek();
      pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
    });

    test("その月曜から当てる新しい推定を、見直した時刻とずれの向きとともに書くこと", async () => {
      expect(await readReviewedEstimates()).toEqual([
        {
          effective_on: firstMonday,
          expenditure_kcal: 2298,
          estimated_at: Date.now(),
          deviation_direction: "negative",
          reviewed_at: Date.now(),
        },
      ]);
    });

    test("今の目標に、その月曜から当てる1日の目安を、主な理由とともに書くこと", async () => {
      expect(await readReviewedDailyGuides()).toEqual([
        {
          goal_id: goalId,
          effective_on: firstMonday,
          energy_kcal: 2300,
          protein_g: 110,
          fat_g: 65,
          carbohydrate_g: 320,
          main_reason: "expenditure_change",
        },
      ]);
    });

    test("推定消費カロリー、1日の目安、週の見直しの順に、その応答の変更で届くこと", () => {
      expect(
        pulled.changes
          .filter(({ kind }) =>
            ["expenditure_estimate", "daily_guide", "weekly_review"].includes(kind),
          )
          .map(({ kind, record }) => ({ kind, effectiveOn: record["effectiveOn"] })),
      ).toEqual([
        { kind: "expenditure_estimate", effectiveOn: firstMonday },
        { kind: "daily_guide", effectiveOn: firstMonday },
        { kind: "weekly_review", effectiveOn: firstMonday },
      ]);
    });
  });

  const recordWeekWithEstimatedSundayMeal = async (): Promise<RecordId> => {
    vi.setSystemTime(Date.parse(`${firstMonday}T00:00:00Z`));
    await recordDailyWeights(sessionToken, daysFrom(addDays(firstMonday, -21), 21), 70);
    await recordMealEnergies(accountId, daysFrom(addDays(firstMonday, -7), 6), 2200);
    const [sundayMealId] = await recordMealEnergies(accountId, [addDays(firstMonday, -1)], 1400);
    if (sundayMealId === undefined) {
      throw new Error("日曜の食事を記録できなかった");
    }
    return sundayMealId;
  };

  const pushSundayPhotoMeal = async (): Promise<RecordId> => {
    const mealId = generateRecordId();
    await pushSyncWrites(sessionToken, {
      writes: [
        createMealWrite({
          meal: { id: mealId, eatenAt: Date.parse(`${addDays(firstMonday, -1)}T10:00:00Z`) },
        }),
      ],
    });
    return mealId;
  };

  const readReviewedKcal = async () => ({
    expenditureKcal: (await readReviewedEstimates()).map(
      ({ expenditure_kcal }) => expenditure_kcal,
    ),
    dailyGuideKcal: (await readReviewedDailyGuides()).map(({ energy_kcal }) => energy_kcal),
  });

  describe("見直す週の日曜に、推定の済んだ食事と、写真を待っている食事があるとき", () => {
    beforeEach(async () => {
      await recordWeekWithEstimatedSundayMeal();
      await pushSundayPhotoMeal();
      await pullSyncChanges(sessionToken);
    });

    test("その日曜を食事を記録した日に数えずに、推定消費カロリーと1日の目安を見直すこと", async () => {
      expect(await readReviewedKcal()).toEqual({ expenditureKcal: [2306], dailyGuideKcal: [2300] });
    });
  });

  describe("見直す週の日曜に、推定の済んだ食事と、推定できなかった食事があるとき", () => {
    beforeEach(async () => {
      await recordWeekWithEstimatedSundayMeal();
      const mealId = await pushSundayPhotoMeal();
      await runInDurableObject(getAccountDurableObject(env, accountId), (_, state) => {
        state.storage.sql.exec(
          "INSERT INTO meal_photo_wait_expirations (meal_id) VALUES (?)",
          mealId,
        );
      });
      await pullSyncChanges(sessionToken);
    });

    test("その日曜を食事を記録した日に数えずに、推定消費カロリーと1日の目安を見直すこと", async () => {
      expect(await readReviewedKcal()).toEqual({ expenditureKcal: [2306], dailyGuideKcal: [2300] });
    });
  });

  describe("見直す週の日曜の推定の済んだ食事に、推定を待っている料理を足したとき", () => {
    beforeEach(async () => {
      const mealId = await recordWeekWithEstimatedSundayMeal();
      await pushSyncWrites(sessionToken, { writes: [createDishWrite(mealId)] });
      await pullSyncChanges(sessionToken);
    });

    test("その日曜を食事を記録した日に数えずに、推定消費カロリーと1日の目安を見直すこと", async () => {
      expect(await readReviewedKcal()).toEqual({ expenditureKcal: [2306], dailyGuideKcal: [2300] });
    });
  });

  describe("見直す週の日曜に、推定の済んだ食事と、kcal の分からない材料だけの食事があるとき", () => {
    beforeEach(async () => {
      await recordWeekWithEstimatedSundayMeal();
      await recordMealEnergies(accountId, [addDays(firstMonday, -1)], undefined);
      await pullSyncChanges(sessionToken);
    });

    test("その日曜を食事を記録した日に数えずに、推定消費カロリーと1日の目安を見直すこと", async () => {
      expect(await readReviewedKcal()).toEqual({ expenditureKcal: [2306], dailyGuideKcal: [2300] });
    });
  });

  describe("いつも朝昼夜を記録する人が、見直す週の2日で昼を書き忘れたとき", () => {
    beforeEach(async () => {
      vi.setSystemTime(Date.parse(`${firstMonday}T00:00:00Z`));
      await recordDailyWeights(sessionToken, daysFrom(addDays(firstMonday, -21), 21), 70);
      const twoWeeks = daysFrom(addDays(firstMonday, -14), 14);
      await recordMealEnergies(accountId, twoWeeks, 600, "07:00");
      await recordMealEnergies(accountId, twoWeeks.slice(0, 12), 700, "12:30");
      await recordMealEnergies(accountId, twoWeeks, 900, "19:00");
      await pullSyncChanges(sessionToken);
    });

    test("その2日を平均から外し、残りの5日で推定消費カロリーと1日の目安を見直すこと", async () => {
      expect(await readReviewedKcal()).toEqual({ expenditureKcal: [2315], dailyGuideKcal: [2300] });
    });
  });

  describe("見直せる週の月曜に、その月曜から維持の目標に立て直したとき", () => {
    let decision: { status: string };
    beforeEach(async () => {
      await recordFirstWeek();
      decision = await (
        await postGoalSetup(sessionToken, "decisions", {
          requestId: generateRecordId(),
          startedOn: firstMonday,
          choice: { type: "maintain" },
          shown: {
            targetWeightKg: 70,
            dailyGuide: { energyKcal: 2300, proteinG: 110, fatG: 65, carbohydrateG: 320 },
          },
          rejectedCustomTargetWeightCount: 0,
        })
      ).json();
    });

    test("その月曜の見直しは前の目標に、新しい目標の1日の目安はその月曜から当てること", async () => {
      const dailyGuidesOnMonday = await readRows(
        accountId,
        `SELECT g.goal_id = '${goalId}' AS is_previous_goal, r.main_reason IS NOT NULL AS is_reviewed FROM daily_guides g LEFT JOIN reviewed_daily_guides r ON r.daily_guide_id = g.id WHERE g.effective_on = '${firstMonday}' ORDER BY is_previous_goal DESC`,
      );
      expect({ status: decision.status, dailyGuidesOnMonday }).toEqual({
        status: "decided",
        dailyGuidesOnMonday: [
          { is_previous_goal: 1, is_reviewed: 1 },
          { is_previous_goal: 0, is_reviewed: 0 },
        ],
      });
    });
  });

  describe("2つの見直せる週のあとの水曜に、初めて取りに行ったとき", () => {
    beforeEach(async () => {
      await recordFirstWeek();
      await recordDailyWeights(sessionToken, daysFrom(firstMonday, 7), 70);
      await recordMealEnergies(accountId, daysFrom(firstMonday, 7), 2200);
      vi.setSystemTime(Date.now() + 9 * millisecondsPerDay);
      await pullSyncChanges(sessionToken);
    });

    test("古い順に見直し、前の週の推定から続けて、見直した時刻がそろうこと", async () => {
      expect(
        (await readReviewedEstimates()).map(({ effective_on, expenditure_kcal, reviewed_at }) => ({
          effective_on,
          expenditure_kcal,
          reviewed_at,
        })),
      ).toEqual([
        { effective_on: firstMonday, expenditure_kcal: 2298, reviewed_at: Date.now() },
        { effective_on: addDays(firstMonday, 7), expenditure_kcal: 2263, reviewed_at: Date.now() },
      ]);
    });

    test("前の週の1日の目安から続けて、1週に1つの1日の目安を書くこと", async () => {
      expect(
        (await readReviewedDailyGuides()).map(({ effective_on, energy_kcal }) => ({
          effective_on,
          energy_kcal,
        })),
      ).toEqual([
        { effective_on: firstMonday, energy_kcal: 2300 },
        { effective_on: addDays(firstMonday, 7), energy_kcal: 2250 },
      ]);
    });
  });
});
