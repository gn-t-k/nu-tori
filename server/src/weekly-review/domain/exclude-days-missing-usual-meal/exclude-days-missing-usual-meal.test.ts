import { describe, expect, test } from "vitest";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { daysFrom } from "../../testing/days-from";
import { excludeDaysMissingUsualMeal } from "./index";

type KcalOfMeals = { 朝?: number; 昼?: number; 夜?: number; 間食?: number };

const threeMeals: KcalOfMeals = { 朝: 500, 昼: 700, 夜: 800 };
const withoutLunch: KcalOfMeals = { 朝: 500, 夜: 800 };

const excludedFrom = (...kcalOfMeals: KcalOfMeals[]): string[] =>
  excludedWithAnswers({}, ...kcalOfMeals);

const excludedWithAnswers = (
  missingMealAnswers: MissingMealAnswerOfSlots,
  ...kcalOfMeals: KcalOfMeals[]
): string[] => {
  const days = daysFrom("2026-10-01", kcalOfMeals.length).map((calendarDay, index) => {
    const { 間食: snackKcal = 0, ...kcalOfMainSlots } = kcalOfMeals[index] ?? {};
    return {
      calendarDay,
      kcal: Object.values(kcalOfMainSlots).reduce((sum, kcal) => sum + kcal, snackKcal),
      kcalOfMainSlots,
    };
  });
  const kept = excludeDaysMissingUsualMeal(days, missingMealAnswers);
  return days.filter((day) => !kept.includes(day)).map(({ calendarDay }) => calendarDay);
};

const times = (count: number, meals: KcalOfMeals): KcalOfMeals[] =>
  Array.from({ length: count }, () => meals);

describe("いつもの食事を書き忘れたらしい日を外す", () => {
  test("いつも記録する昼が無く、合計も昼の半分より多く減った日を外すこと", () => {
    expect(excludedFrom(...times(6, threeMeals), withoutLunch)).toEqual(["2026-10-07"]);
  });

  test("昼が無くても、合計の減り方が昼のちょうど半分なら外さないこと", () => {
    expect(excludedFrom(...times(6, threeMeals), { 朝: 500, 夜: 1150 })).toEqual([]);
  });

  test("昼の代わりに間食の時間に食べた日を外さないこと", () => {
    expect(excludedFrom(...times(6, threeMeals), { ...withoutLunch, 間食: 700 })).toEqual([]);
  });

  test("朝を一度も記録しない人の、昼と夜だけの日を外さないこと", () => {
    expect(excludedFrom(...times(7, { 昼: 900, 夜: 1100 }))).toEqual([]);
  });

  test("昼を記録した日がちょうど3分の1なら、昼の無い日を外すこと", () => {
    expect(excludedFrom(...times(3, threeMeals), ...times(6, withoutLunch))).toEqual(
      daysFrom("2026-10-04", 6),
    );
  });

  test("昼を記録した日が3分の1に満たなければ、昼をいつもの食事とみなさないこと", () => {
    expect(excludedFrom(...times(3, threeMeals), ...times(7, withoutLunch))).toEqual([]);
  });

  test("昼を記録した日が2日だけなら、昼をいつもの食事とみなさないこと", () => {
    expect(excludedFrom({ 昼: 700 }, { 昼: 700 }, ...times(5, { 朝: 500 }))).toEqual([]);
  });

  test("全部記録した日が無くても、食事ごとのいつもの量の合計と比べて外すこと", () => {
    expect(
      excludedFrom(...times(4, { 朝: 500, 昼: 700 }), ...times(4, { 朝: 500, 夜: 800 })),
    ).toEqual(daysFrom("2026-10-01", 8));
  });

  test("記録のある日が6日なら、どの日も外さないこと", () => {
    expect(excludedFrom(...times(5, threeMeals), withoutLunch)).toEqual([]);
  });

  test("昼を食べないことが多いと答えた人の、昼の無い日を外さないこと", () => {
    expect(excludedWithAnswers({ 昼: "skipped" }, ...times(6, threeMeals), withoutLunch)).toEqual(
      [],
    );
  });

  test("昼を食べないことが多いと答えた人でも、いつも記録する夜が無い日は外すこと", () => {
    expect(
      excludedWithAnswers({ 昼: "skipped" }, ...times(6, threeMeals), { 朝: 500, 昼: 700 }),
    ).toEqual(["2026-10-07"]);
  });

  test("昼の書き忘れが多いと答えた人の昼の無い日を、昼を一度も記録していなくても外すこと", () => {
    expect(excludedWithAnswers({ 昼: "forgotten" }, ...times(8, withoutLunch))).toEqual(
      daysFrom("2026-10-01", 8),
    );
  });

  test("昼の書き忘れが多いと答えた人の昼の無い日を、記録のある日が6日でも外すこと", () => {
    expect(excludedWithAnswers({ 昼: "forgotten" }, ...times(5, threeMeals), withoutLunch)).toEqual(
      ["2026-10-06"],
    );
  });
});
