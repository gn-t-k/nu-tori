import { beforeEach, describe, expect, test } from "vitest";
import { countReviewedWeekMealDays } from "./index";
import { daysFrom } from "../../testing/days-from";

const reviewedMonday = "2026-10-19";

const intakesOn = (calendarDays: string[]) =>
  calendarDays.map((calendarDay) => ({ calendarDay, kcal: 2000, kcalOfMainSlots: {} }));

describe("前に見直せた週の食事を記録した日数", () => {
  describe("その週に食事を記録した日が5日あるとき", () => {
    let counted: number;
    beforeEach(() => {
      counted = countReviewedWeekMealDays(reviewedMonday, intakesOn(daysFrom("2026-10-12", 5)), {});
    });

    test("5日と数えること", () => {
      expect(counted).toBe(5);
    });
  });

  describe("見直したあとに食事を消して、その週に食事を記録した日が無くなったとき", () => {
    let counted: number;
    beforeEach(() => {
      counted = countReviewedWeekMealDays(reviewedMonday, intakesOn([]), {});
    });

    test("見送らない最小の1日と数えること", () => {
      expect(counted).toBe(1);
    });
  });
});
