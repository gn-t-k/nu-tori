import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { addDays } from "../../domain/add-days";
import { createRecordChangeWriter } from "../../durable-object/create-record-change-writer";
import { createRecordKindStores } from "../../durable-object/create-record-kind-stores";
import { regularSubscriptionAccount } from "../../durable-object/testing/regular-subscription-account";
import {
  buildReplyContextRecords as build,
  type RecordedMeal,
} from "../../reply/durable-object/testing/build-reply-context-records";
import { insertRecordedMeal } from "../../reply/durable-object/testing/insert-recorded-meal";
import {
  type IntakeSummary,
  type IntakeSummaryQuery,
  summarizeIntake,
} from "../domain/summarize-intake";

describe("食べた量をまとめる", () => {
  test("期間全体と区切りごとに、1日の合計の平均と、日の数を返すこと", async () => {
    const meals = [
      ...dayOfMeals(1, "2026-08-30", 2000),
      ...dayOfMeals(11, "2026-08-31", 2200),
      ...dayOfMeals(21, "2026-09-01", 1500),
    ];

    expect(
      await summarize(meals, {
        days: { firstDay: "2026-08-30", lastDay: "2026-09-02" },
        by: "month",
      }),
    ).toEqual({
      whole: averageOf(3, 1900),
      groups: [
        { span: { firstDay: "2026-08-30", lastDay: "2026-08-31" }, ...averageOf(2, 2100) },
        { span: { firstDay: "2026-09-01", lastDay: "2026-09-02" }, ...averageOf(1, 1500) },
      ],
    });
  });

  test("平日と土日に分けること", async () => {
    const meals = [
      ...dayOfMeals(1, "2026-09-04", 1800),
      ...dayOfMeals(11, "2026-09-05", 2400),
      ...dayOfMeals(21, "2026-09-06", 2600),
      ...dayOfMeals(31, "2026-09-07", 2000),
    ];

    expect((await summarize(meals, { by: "weekday_or_weekend" })).groups).toEqual([
      { span: "weekday", ...averageOf(2, 1900) },
      { span: "weekend", ...averageOf(2, 2500) },
    ]);
  });

  test("いつもの食事が抜けた日は、期間より前の記録と比べて見分け、平均に入れないこと", async () => {
    const usualDays = Array.from({ length: 10 }, (_, index) =>
      dayOfMeals(index * 10 + 1, addDays("2026-08-20", index), 2000),
    ).flat();
    const meals = [
      ...usualDays,
      ...dayOfMeals(201, "2026-09-01", 2000),
      ...dayOfMeals(211, "2026-09-02", 2000).slice(0, 1),
    ];

    expect((await summarize(meals, {})).whole).toEqual({
      ...averageOf(1, 2000),
      recordedDayCount: 2,
    });
  });

  test("期間の途中で朝食をやめても、やめたあとの日を、週の見直しと同じく直前の4週と比べて平均に入れること", async () => {
    const meals = Array.from({ length: 112 }, (_, index) =>
      dayOfMeals(index * 10 + 1, addDays("2026-05-04", index), 2000).slice(index < 56 ? 0 : 1),
    ).flat();

    expect(
      (
        await summarize(meals, {
          days: { firstDay: "2026-05-04", lastDay: "2026-08-23" },
          by: "month",
        })
      ).groups.at(-1),
    ).toMatchObject({ recordedDayCount: 23, averagedDayCount: 23 });
  });

  test("推定の済んでいない食事がある日と、尋ねた日は、平均に入れないこと", async () => {
    const meals = [
      ...dayOfMeals(1, "2026-09-01", 2000),
      ...dayOfMeals(11, "2026-09-02", 1200),
      { ...build.meal(15, "2026-09-02T06:30:00Z"), estimation: "awaiting" as const },
      ...dayOfMeals(21, "2026-09-10", 900),
    ];

    expect((await summarize(meals, {})).whole).toEqual({
      ...averageOf(1, 2000),
      recordedDayCount: 3,
    });
  });

  test("P・F・C のどれかが分からない日は、平均に入れないこと", async () => {
    const meals = [
      ...dayOfMeals(1, "2026-09-01", 2000),
      build.meal(11, "2026-09-02T03:00:00Z", [
        build.dish("ラーメン", [build.ingredient("麺", 100, { energy_kcal: 2000 })]),
      ]),
    ];

    expect((await summarize(meals, {})).whole).toEqual({
      ...averageOf(1, 2000),
      recordedDayCount: 2,
    });
  });

  test("食べた土地の日付で、どの日の食事かを決めること", async () => {
    expect(
      (await summarize(dayOfMeals(1, "2026-09-01", 2000).map(eatenInNewYork), {})).whole,
    ).toEqual(averageOf(1, 2000));
  });

  describe("1日の目安があるとき", () => {
    test("平均に使った日の目安の平均との差を返すこと", async () => {
      const meals = [...dayOfMeals(1, "2026-09-02", 2000), ...dayOfMeals(11, "2026-09-03", 1900)];

      expect((await summarize(meals, {}, guide)).whole.differenceFromGuide).toEqual({
        energyKcal: 150,
        proteinG: 97.5 - 105,
        fatG: 65 - 55,
        carbohydrateG: 243.75 - 270,
      });
    });

    test("目安の無い日が混じっていたら、差を出さないこと", async () => {
      const meals = [...dayOfMeals(1, "2026-09-01", 2000), ...dayOfMeals(11, "2026-09-03", 1900)];

      expect((await summarize(meals, {}, guide)).whole.differenceFromGuide).toBeUndefined();
    });
  });

  test("記録が無ければ、平均を出さないこと", async () => {
    expect((await summarize([], { by: "weekday_or_weekend" })).whole).toEqual({
      recordedDayCount: 0,
      averagedDayCount: 0,
      average: undefined,
      differenceFromGuide: undefined,
    });
  });
});

const guide = build.dailyGuide(
  901,
  { goalId: build.id(900), expenditureEstimateId: build.id(902) },
  "2026-09-02",
  1800,
);

const dayOfMeals = (firstN: number, calendarDay: string, energyKcal: number): RecordedMeal[] =>
  [
    { n: firstN, eatenAt: `${addDays(calendarDay, -1)}T23:00:00Z`, share: 0.25 },
    { n: firstN + 1, eatenAt: `${calendarDay}T03:00:00Z`, share: 0.25 },
    { n: firstN + 2, eatenAt: `${calendarDay}T10:00:00Z`, share: 0.5 },
  ].map(({ n, eatenAt, share }) =>
    build.meal(n, eatenAt, [
      build.dish("定食", [
        build.ingredient("ご飯", 100, {
          energy_kcal: energyKcal * share,
          protein_g: (energyKcal * share) / 20,
          fat_g: (energyKcal * share) / 30,
          carbohydrate_g: (energyKcal * share) / 8,
        }),
      ]),
    ]),
  );

const eatenInNewYork = (recorded: RecordedMeal): RecordedMeal => ({
  ...recorded,
  meal: {
    ...recorded.meal,
    eatenAt: new Date(recorded.meal.eatenAt.getTime() + 13 * 60 * 60 * 1000),
    eatenAtUtcOffsetSeconds: -4 * 60 * 60,
  },
});

const averageOf = (dayCount: number, energyKcal: number) => ({
  recordedDayCount: dayCount,
  averagedDayCount: dayCount,
  average: {
    energyKcal: expect.closeTo(energyKcal),
    proteinG: expect.closeTo(energyKcal / 20),
    fatG: expect.closeTo(energyKcal / 30),
    carbohydrateG: expect.closeTo(energyKcal / 8),
  },
  differenceFromGuide: undefined,
});

const summarize = (
  meals: readonly RecordedMeal[],
  query: Partial<IntakeSummaryQuery>,
  dailyGuide?: ReturnType<typeof build.dailyGuide>,
): Promise<IntakeSummary> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), (_instance, state) => {
    const stores = createRecordKindStores(state.storage, regularSubscriptionAccount);
    for (const meal of meals) {
      insertRecordedMeal(stores, createRecordChangeWriter(state.storage), meal);
    }
    if (dailyGuide !== undefined) {
      stores.expenditureEstimate.insert(
        build.expenditureEstimate(902, dailyGuide.effectiveOn, 2200),
      );
      stores.goal.insert(
        build.goal(900, dailyGuide.effectiveOn, {
          targetWeightKg: 65,
          weightChange: undefined,
        }),
      );
      stores.dailyGuide.insert(dailyGuide);
    }
    return summarizeIntake(
      stores,
      { days: { firstDay: "2026-09-01", lastDay: "2026-09-30" }, by: "month", ...query },
      "2026-09-10",
    );
  });
