import { describe, expect, test } from "vitest";
import type { MissingMealAnswerOfSlots } from "../../../missing-meal-question/domain/missing-meal-question";
import { daysFrom } from "../../testing/days-from";
import { findRecordedMealDays } from "./index";

type KcalOfMeals = { 朝?: number; 昼?: number; 夜?: number };

const threeMeals: KcalOfMeals = { 朝: 300, 昼: 500, 夜: 1500 };
const withoutDinner: KcalOfMeals = { 朝: 300, 昼: 500 };
const reviewedMonday = "2026-11-02";
const reviewedWeek = daysFrom("2026-10-26", 7);

const fourWeeksOf = (mealsOn: (dayOfWeek: number, week: number) => KcalOfMeals): KcalOfMeals[] =>
  Array.from({ length: 28 }, (_, index) => mealsOn(index % 7, Math.floor(index / 7)));

const fullyRecordedDays = (
  kcalOfMeals: readonly KcalOfMeals[],
  missingMealAnswers: MissingMealAnswerOfSlots,
): string[] =>
  findRecordedMealDays(
    reviewedMonday,
    daysFrom("2026-10-05", kcalOfMeals.length).map((calendarDay, index) => {
      const kcalOfMainSlots = kcalOfMeals[index] ?? {};
      return {
        calendarDay,
        kcal: Object.values(kcalOfMainSlots).reduce((sum, kcal) => sum + kcal, 0),
        kcalOfMainSlots,
      };
    }),
    missingMealAnswers,
  ).fullyRecordedDays.map(({ calendarDay }) => calendarDay);

describe("見直す週の、全部の食事を記録できた日を選ぶ", () => {
  describe("夜を食べないことが多いと答えたとき", () => {
    test("夜の無い日の合計がほかの日の半分に満たなくても、外さないこと", () => {
      const dinnerThreeDaysMissing = fourWeeksOf((day) =>
        [0, 2, 4].includes(day) ? withoutDinner : threeMeals,
      );
      expect(fullyRecordedDays(dinnerThreeDaysMissing, { 夜: "skipped" })).toEqual(reviewedWeek);
    });

    test("昼を多く食べて朝も無い日を、夜の無い分だけ少ないことで外さないこと", () => {
      const lastDayWithBigLunch = fourWeeksOf((day, week) => {
        if (week === 3 && day === 6) {
          return { 昼: 1400 };
        }
        return day % 2 === 0 ? { 朝: 300, 昼: 700 } : { 朝: 300, 昼: 700, 夜: 1000 };
      });
      expect(fullyRecordedDays(lastDayWithBigLunch, { 夜: "skipped" })).toEqual(reviewedWeek);
    });

    test("いつも記録する昼を書き忘れた日は、夜を記録していても外すこと", () => {
      const lunchMissingOnLastDay = fourWeeksOf((day, week) => {
        if (week === 3 && day === 6) {
          return { 朝: 300, 夜: 1500 };
        }
        return day % 2 === 0 ? withoutDinner : threeMeals;
      });
      expect(fullyRecordedDays(lunchMissingOnLastDay, { 夜: "skipped" })).toEqual(
        reviewedWeek.slice(0, 6),
      );
    });
  });

  describe("昼の書き忘れが多いと答えたとき", () => {
    test("昼を一度も記録していなくても、昼の無い日を外すこと", () => {
      expect(
        fullyRecordedDays(
          fourWeeksOf(() => ({ 朝: 400, 夜: 1200 })),
          { 昼: "forgotten" },
        ),
      ).toEqual([]);
    });

    test("記録のある日が6日でも、昼の無い日を外すこと", () => {
      const sixDays = [...fourWeeksOf(() => threeMeals).slice(0, 5), { 朝: 300, 夜: 1500 }];
      expect(
        findRecordedMealDays(
          "2026-10-12",
          daysFrom("2026-10-05", 6).map((calendarDay, index) => ({
            calendarDay,
            kcal: 1800,
            kcalOfMainSlots: sixDays[index] ?? {},
          })),
          { 昼: "forgotten" },
        ).fullyRecordedDays.map(({ calendarDay }) => calendarDay),
      ).toEqual(daysFrom("2026-10-05", 5));
    });

    test("昼を記録した日でも、夜の書き忘れらしい日は外すこと", () => {
      const dinnerMissingOnLastDay = fourWeeksOf((day, week) => {
        if (week === 3 && day === 6) {
          return { 朝: 400, 昼: 500 };
        }
        return day === 0 ? { 朝: 400, 昼: 500, 夜: 1200 } : { 朝: 400, 夜: 1200 };
      });
      expect(fullyRecordedDays(dinnerMissingOnLastDay, { 昼: "forgotten" })).toEqual([
        "2026-10-26",
      ]);
    });
  });
});
