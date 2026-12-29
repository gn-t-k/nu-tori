import { beforeEach, describe, expect, test } from "vitest";
import { learnUsualMealTimes } from "./learn-usual-meal-times";

const tokyoOffsetSeconds = 9 * 60 * 60;

const mealAt = (day: number, time: string) => ({
  eatenAt: new Date(`2026-12-${String(day).padStart(2, "0")}T${time}:00+09:00`),
  eatenAtUtcOffsetSeconds: tokyoOffsetSeconds,
});

const honoluluLunch = (day: number) => ({
  eatenAt: new Date(`2026-12-0${day}T12:00:00-10:00`),
  eatenAtUtcOffsetSeconds: -10 * 60 * 60,
});

const learn = (
  meals: Parameters<typeof learnUsualMealTimes>[0],
  missingMealAnswers: Parameters<typeof learnUsualMealTimes>[1] = {},
) => learnUsualMealTimes(meals, missingMealAnswers);

describe("いつもの食事の時刻を学ぶ", () => {
  test("食事が無いと、学ばないこと", () => {
    expect(learn([])).toBeUndefined();
  });

  test("同じ時間帯の記録が2日だけなら、学ばないこと", () => {
    expect(learn([mealAt(1, "12:00"), mealAt(2, "12:10")])).toBeUndefined();
  });

  test("3日そろうと、その時間帯の時刻の中央値を5分単位に切り捨てて学ぶこと", () => {
    expect(learn([mealAt(1, "12:00"), mealAt(2, "14:30"), mealAt(3, "12:13")])).toEqual({
      times: [{ slot: "昼", minuteOfDay: 12 * 60 + 10 }],
    });
  });

  test("同じ日の同じ時間帯に2回食べたら、早いほうだけを数えること", () => {
    expect(
      learn([mealAt(1, "21:00"), mealAt(1, "19:00"), mealAt(2, "19:00"), mealAt(3, "19:00")]),
    ).toEqual({ times: [{ slot: "夜", minuteOfDay: 19 * 60 }] });
  });

  test("朝・昼・夜を別々に、早い順に学ぶこと", () => {
    const days = [1, 2, 3];
    expect(
      learn(["19:30", "07:00", "12:30"].flatMap((time) => days.map((day) => mealAt(day, time)))),
    ).toEqual({
      times: [
        { slot: "朝", minuteOfDay: 7 * 60 },
        { slot: "昼", minuteOfDay: 12 * 60 + 30 },
        { slot: "夜", minuteOfDay: 19 * 60 + 30 },
      ],
    });
  });

  test("記録した日の半分に満たない時間帯は、学ばないこと", () => {
    const dinners = [1, 2, 3, 4, 5, 6, 7].map((day) => mealAt(day, "19:00"));
    const breakfasts = [1, 2, 3].map((day) => mealAt(day, "07:00"));
    expect(learn([...dinners, ...breakfasts])).toEqual({
      times: [{ slot: "夜", minuteOfDay: 19 * 60 }],
    });
  });

  test("記録した日のちょうど半分ある時間帯は、学ぶこと", () => {
    const dinners = [1, 2, 3, 4, 5, 6].map((day) => mealAt(day, "19:00"));
    const breakfasts = [1, 2, 3].map((day) => mealAt(day, "07:00"));
    expect(learn([...dinners, ...breakfasts])?.times.map(({ slot }) => slot)).toEqual(["朝", "夜"]);
  });

  test("間食と深夜の記録からは、学ばないこと", () => {
    expect(
      learn(["00:30", "15:30"].flatMap((time) => [1, 2, 3].map((day) => mealAt(day, time)))),
    ).toBeUndefined();
  });

  test("食べた土地の時計の時刻で数えること", () => {
    expect(learn([1, 2, 3].map(honoluluLunch))).toEqual({
      times: [{ slot: "昼", minuteOfDay: 12 * 60 }],
    });
  });

  describe("昼と夜を3日ずつ記録したとき", () => {
    let meals: ReturnType<typeof mealAt>[];
    beforeEach(() => {
      meals = ["12:00", "19:00"].flatMap((time) => [1, 2, 3].map((day) => mealAt(day, time)));
    });

    test("昼を食べないことが多い人には、昼を学ばないこと", () => {
      expect(learn(meals, { 昼: "skipped" })).toEqual({
        times: [{ slot: "夜", minuteOfDay: 19 * 60 }],
      });
    });

    test("昼の書き忘れが多い人には、昼も学ぶこと", () => {
      expect(learn(meals, { 昼: "forgotten" })?.times.map(({ slot }) => slot)).toEqual([
        "昼",
        "夜",
      ]);
    });
  });
});
