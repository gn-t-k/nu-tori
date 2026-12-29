import { describe, expect, test } from "vitest";
import type { MainMealSlot } from "../../../meal/domain/meal-slot";
import { daysFrom } from "../../../weekly-review/testing/days-from";
import { chooseMissingMealQuestion } from "./index";

const reviewedMonday = "2026-10-19";
const fourWeeksAgo = "2026-09-21";
const twoWeeksAgo = "2026-10-05";

const daysWith = (firstDay: string, count: number, slots: readonly MainMealSlot[]) =>
  daysFrom(firstDay, count).map((calendarDay) => ({
    calendarDay,
    kcal: 1500,
    kcalOfMainSlots: Object.fromEntries(slots.map((slot) => [slot, 700])),
  }));

const choose = (inputs: Partial<Parameters<typeof chooseMissingMealQuestion>[0]>) =>
  chooseMissingMealQuestion({
    reviewedMonday,
    startedUsingOn: fourWeeksAgo,
    recordedEnergyIntakes: daysWith(twoWeeksAgo, 14, ["朝", "夜"]),
    askedQuestions: [],
    ...inputs,
  });

describe("記録の無い日が多い食事を1つ選ぶ", () => {
  test("昼の記録がいつも無ければ、直近の2週間で昼が無い日の数とともに昼を選ぶこと", () => {
    expect(choose({})).toEqual({ slot: "昼", missingDayCount: 14 });
  });

  test("直近の2週間より前の昼が無い日を、日数に数えないこと", () => {
    expect(
      choose({ recordedEnergyIntakes: daysWith(fourWeeksAgo, 28, ["朝", "夜"]) }),
    ).toMatchObject({ missingDayCount: 14 });
  });

  test("記録のある日が10日なら選び、9日なら選ばないこと", () => {
    expect(choose({ recordedEnergyIntakes: daysWith(twoWeeksAgo, 10, ["朝", "夜"]) })).toEqual({
      slot: "昼",
      missingDayCount: 10,
    });
    expect(
      choose({ recordedEnergyIntakes: daysWith(twoWeeksAgo, 9, ["朝", "夜"]) }),
    ).toBeUndefined();
  });

  test("昼の無い日が、記録のある日のちょうど半分なら選び、半分に満たなければ選ばないこと", () => {
    const lunchMissingDays = daysWith("2026-10-13", 6, ["朝", "夜"]);
    expect(
      choose({
        recordedEnergyIntakes: [
          ...daysWith(twoWeeksAgo, 6, ["朝", "昼", "夜"]),
          ...lunchMissingDays,
        ],
      }),
    ).toEqual({
      slot: "昼",
      missingDayCount: 6,
    });
    expect(
      choose({
        recordedEnergyIntakes: [
          ...daysWith(twoWeeksAgo, 7, ["朝", "昼", "夜"]),
          ...lunchMissingDays,
        ],
      }),
    ).toBeUndefined();
  });

  test("前の2週間に昼が無くても、直近の2週間に昼を記録していれば選ばないこと", () => {
    expect(
      choose({
        recordedEnergyIntakes: [
          ...daysWith(fourWeeksAgo, 14, ["朝", "夜"]),
          ...daysWith(twoWeeksAgo, 14, ["朝", "昼", "夜"]),
        ],
      }),
    ).toBeUndefined();
  });

  test("使い始めて2週間たった月曜から選ぶこと", () => {
    expect(choose({ startedUsingOn: twoWeeksAgo })).toBeDefined();
    expect(choose({ startedUsingOn: "2026-10-06" })).toBeUndefined();
  });

  test("いちばん多く無い食事を選び、同じ数なら昼・夜・朝の順に選ぶこと", () => {
    expect(
      choose({
        recordedEnergyIntakes: [
          ...daysWith(twoWeeksAgo, 3, ["昼"]),
          ...daysWith("2026-10-08", 11, ["朝"]),
        ],
      }),
    ).toMatchObject({ slot: "夜" });
    expect(choose({ recordedEnergyIntakes: daysWith(twoWeeksAgo, 14, ["朝"]) })).toMatchObject({
      slot: "昼",
    });
  });

  test("聞いたことのある昼は選ばず、4週間たてば次の食事を選ぶこと", () => {
    const onlyBreakfast = daysWith(twoWeeksAgo, 14, ["朝"]);
    const askedLunchOn = (askedOn: string) =>
      choose({
        recordedEnergyIntakes: onlyBreakfast,
        askedQuestions: [{ slot: "昼", askedOn }],
      });
    expect(askedLunchOn("2026-09-21")).toMatchObject({ slot: "夜" });
    expect(askedLunchOn("2026-09-28")).toBeUndefined();
  });
});
