import { beforeEach, describe, expect, test } from "vitest";
import type { MealSearchResult } from "../../meal/domain/search-meals";
import { renderMealSearchResult } from "./render-meal-search-result";

describe("食事を探した結果の文", () => {
  let newestMeal: MealSearchResult["newestMeals"][number];
  let result: MealSearchResult;
  beforeEach(() => {
    newestMeal = {
      eatenAt: "2026-09-12T19:30",
      estimation: "settled",
      dishNames: ["カレーライス", "サラダ"],
      unrepeatableDishNames: [],
      nutrients: {
        energyKcal: { type: "exactly", value: 780 },
        proteinG: { type: "exactly", value: 21 },
        fatG: { type: "exactly", value: 26 },
        carbohydrateG: { type: "exactly", value: 112 },
      },
    };
    result = {
      matchedMealCount: 1,
      matchedDayCount: 1,
      recordedDayCount: 28,
      mealWithoutDishesCount: 0,
      newestMeals: [newestMeal],
    };
  });

  test("数と、年の付いた日時・料理・栄養を並べること", () => {
    expect(renderMealSearchResult(result)).toBe(
      [
        "当てはまる食事: 1食（1日）",
        "この期間で食事の記録がある日: 28日",
        "- 2026/09/12(土) 19:30 カレーライス、サラダ: 780 kcal、P 21 g、F 26 g、C 112 g",
      ].join("\n"),
    );
  });

  test("当てはまる食事が無ければ、無しと、料理の分からない食事の数を書くこと", () => {
    expect(
      renderMealSearchResult({
        matchedMealCount: 0,
        matchedDayCount: 0,
        recordedDayCount: 28,
        mealWithoutDishesCount: 2,
        newestMeals: [],
      }),
    ).toBe(
      [
        "当てはまる食事: 無し",
        "この期間で食事の記録がある日: 28日",
        "探した期間と時間帯に、料理の分からない食事も 2食ある",
      ].join("\n"),
    );
  });

  test("並べた食事のほかにも当てはまる食事があれば、残りの数を書くこと", () => {
    expect(
      renderMealSearchResult({ ...result, matchedMealCount: 25, matchedDayCount: 24 }),
    ).toMatch(/\nほかに、これより古い 24食$/);
  });

  test("推定が済んでいない食事には、推定しているところだと書くこと", () => {
    expect(
      renderMealSearchResult({
        ...result,
        newestMeals: [{ ...newestMeal, estimation: "awaiting" }],
      }),
    ).toContain("19:30 （推定しているところ）カレーライス");
  });

  test("同じものを記録できない料理があれば、名前を添えること", () => {
    expect(
      renderMealSearchResult({
        ...result,
        newestMeals: [{ ...newestMeal, unrepeatableDishNames: ["サラダ"] }],
      }),
    ).toContain("C 112 g（同じものを記録できない料理: サラダ）");
  });
});
