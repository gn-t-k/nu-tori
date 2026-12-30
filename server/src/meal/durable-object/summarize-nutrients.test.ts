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
import { type NutrientSummary, summarizeNutrients } from "../domain/summarize-nutrients";

describe("ビタミンやミネラルの量をまとめる", () => {
  test("1日の合計の平均と、日の数を返すこと", async () => {
    expect(
      await summarize([
        ...dayOfMeals(1, "2026-09-01", "定食", 2),
        ...dayOfMeals(11, "2026-09-02", "定食", 4),
      ]),
    ).toMatchObject({
      recordedDayCount: 2,
      averagedDayCount: 2,
      nutrients: [
        {
          name: "iron_mg",
          averagePerDay: { type: "exactly", value: 9 },
          recordedTotal: { type: "exactly", value: 18 },
          unknownEnergyShare: 0,
        },
      ],
    });
  });

  test("今日の食事は、平均に入れず、合計と多くとれた料理に入れること", async () => {
    expect(
      await summarize([
        ...dayOfMeals(1, "2026-09-01", "定食", 2),
        ...dayOfMeals(11, "2026-09-10", "レバニラ", 5),
      ]),
    ).toMatchObject({
      recordedDayCount: 2,
      averagedDayCount: 1,
      nutrients: [
        {
          averagePerDay: { value: 6 },
          recordedTotal: { value: 21 },
          topDishes: [
            { dishName: "レバニラ", timesEaten: 3, amount: { type: "exactly", value: 15 } },
            { dishName: "定食", timesEaten: 3, amount: { type: "exactly", value: 6 } },
          ],
        },
      ],
    });
  });

  test("平均を出せる日が無ければ、平均を出さず、合計を返すこと", async () => {
    expect(await summarize(dayOfMeals(1, "2026-09-10", "定食", 2))).toMatchObject({
      recordedDayCount: 1,
      averagedDayCount: 0,
      nutrients: [{ averagePerDay: undefined, recordedTotal: { type: "exactly", value: 6 } }],
    });
  });

  test("値の分からない材料が混じれば「以上」にし、その材料の占めるカロリーの割合を返すこと", async () => {
    expect(
      await summarize([
        ...dayOfMeals(1, "2026-09-01", "定食", 2),
        ...dayOfMeals(11, "2026-09-02", "パン", undefined),
      ]),
    ).toMatchObject({
      nutrients: [
        {
          averagePerDay: { type: "at_least", value: 3 },
          unknownEnergyShare: 0.5,
          topDishes: [{ dishName: "定食" }],
        },
      ],
    });
  });

  test("どの材料の値も分からなければ、0 でなく不明にすること", async () => {
    expect(await summarize(dayOfMeals(1, "2026-09-01", "パン", undefined))).toMatchObject({
      nutrients: [
        {
          averagePerDay: { type: "unknown" },
          recordedTotal: { type: "unknown" },
          unknownEnergyShare: 1,
          topDishes: [],
        },
      ],
    });
  });

  test("値の分からない材料が混じる料理の量は、「以上」にすること", async () => {
    expect(
      await summarize([
        ...dayOfMeals(1, "2026-09-01", "定食", 2),
        ...dayOfMeals(11, "2026-09-02", "定食", undefined),
      ]),
    ).toMatchObject({
      nutrients: [
        {
          topDishes: [{ dishName: "定食", timesEaten: 6, amount: { type: "at_least", value: 6 } }],
        },
      ],
    });
  });

  test("P・F・C のどれかが分からない日は、平均に入れないこと", async () => {
    expect(
      await summarize([
        ...dayOfMeals(1, "2026-09-01", "定食", 2),
        build.meal(11, "2026-09-02T03:00:00Z", [
          build.dish("ラーメン", [build.ingredient("麺", 100, { energy_kcal: 1800, iron_mg: 30 })]),
        ]),
      ]),
    ).toMatchObject({
      recordedDayCount: 2,
      averagedDayCount: 1,
      nutrients: [{ averagePerDay: { value: 6 } }],
    });
  });

  test("多くとれた料理は、多い順に3つまでにすること", async () => {
    const summary = await summarize([
      ...dayOfMeals(1, "2026-09-01", "ご飯", 1),
      ...dayOfMeals(11, "2026-09-02", "納豆", 4),
      ...dayOfMeals(21, "2026-09-03", "あさり", 3),
      ...dayOfMeals(31, "2026-09-04", "牛丼", 2),
    ]);

    expect(summary.nutrients[0]?.topDishes.map(({ dishName }) => dishName)).toEqual([
      "納豆",
      "あさり",
      "牛丼",
    ]);
  });

  test("同じ栄養を2度渡されても、1つにまとめること", async () => {
    expect(
      (await summarize(dayOfMeals(1, "2026-09-01", "定食", 2), ["iron_mg", "iron_mg"])).nutrients,
    ).toHaveLength(1);
  });
});

const dayOfMeals = (
  firstN: number,
  calendarDay: string,
  dishName: string,
  ironMgPerMeal: number | undefined,
): RecordedMeal[] =>
  [
    `${addDays(calendarDay, -1)}T23:00:00Z`,
    `${calendarDay}T03:00:00Z`,
    `${calendarDay}T10:00:00Z`,
  ].map((eatenAt, index) =>
    build.meal(firstN + index, eatenAt, [
      build.dish(dishName, [
        build.ingredient(dishName, 100, {
          energy_kcal: 600,
          protein_g: 30,
          fat_g: 20,
          carbohydrate_g: 75,
          ...(ironMgPerMeal === undefined ? {} : { iron_mg: ironMgPerMeal }),
        }),
      ]),
    ]),
  );

const summarize = (
  meals: readonly RecordedMeal[],
  nutrients: Parameters<typeof summarizeNutrients>[1]["nutrients"] = ["iron_mg"],
): Promise<NutrientSummary> =>
  runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), (_instance, state) => {
    const stores = createRecordKindStores(state.storage, regularSubscriptionAccount);
    for (const meal of meals) {
      insertRecordedMeal(stores, createRecordChangeWriter(state.storage), meal);
    }
    return summarizeNutrients(
      stores,
      { days: { firstDay: "2026-09-01", lastDay: "2026-09-30" }, nutrients },
      "2026-09-10",
    );
  });
