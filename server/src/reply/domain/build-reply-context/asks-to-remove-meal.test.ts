import { beforeEach, describe, expect, test } from "vitest";
import type { MealCorrection } from "../../../ai-utterance/domain/meal-correction";
import { type RecordId, recordIdSchema } from "../../../domain/record-id";
import { asksToRemoveMeal } from "./asks-to-remove-meal";

const id = (n: number): RecordId =>
  recordIdSchema.parse(`00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`);

describe("その食事の記録を消していいか尋ねた返事か", () => {
  let breakfast: Parameters<typeof asksToRemoveMeal>[1];
  let lunch: Parameters<typeof asksToRemoveMeal>[1];
  let halvedBreakfast: MealCorrection;
  beforeEach(() => {
    const eatenAtUtcOffsetSeconds = 9 * 60 * 60;
    breakfast = { id: id(1), eatenAt: new Date("2026-10-09T22:45:00Z"), eatenAtUtcOffsetSeconds };
    lunch = { id: id(2), eatenAt: new Date("2026-10-10T03:20:00Z"), eatenAtUtcOffsetSeconds };
    halvedBreakfast = {
      type: "dish_quantity",
      mealId: id(1),
      dishId: id(3),
      name: "納豆ごはん",
      unit: "杯",
      fromQuantity: 1,
      toQuantity: 0.5,
    };
  });

  const judge = (
    body: string,
    mealIds: readonly RecordId[],
    mealCorrections: readonly MealCorrection[] = [],
  ) =>
    [breakfast, lunch].map((meal) =>
      asksToRemoveMeal(
        { body, mealIds: [...mealIds], mealCorrections: [...mealCorrections] },
        meal,
      ),
    );

  test("指し示した食事が1つなら、時刻が書いていなくても、その食事だけを尋ねたとみなすこと", () => {
    expect(judge("お昼のカレーの記録を消していいですか？", [id(2)])).toEqual([false, true]);
  });

  test("いくつも指し示していれば、尋ねた文に時刻のある食事だけを尋ねたとみなすこと", () => {
    expect(
      judge("7:45 の食事はそのままです。12:20 のカレーの記録を消していいですか？", [id(1), id(2)]),
    ).toEqual([false, true]);
    expect(
      judge("7:45 の納豆ごはんと 12:20 のカレーの記録を消していいですか？", [id(1), id(2)]),
    ).toEqual([true, true]);
  });

  test("同じ返事で直した食事は、尋ねたとみなさないこと", () => {
    expect(
      judge(
        "納豆ごはんを半分に直しました。カレーの記録を消していいですか？",
        [id(1), id(2)],
        [halvedBreakfast],
      ),
    ).toEqual([false, true]);
  });

  test("食事の記録でないものを消していいか尋ねた返事は、数えないこと", () => {
    expect(judge("緑茶だけを消していいですか？", [id(2)])).toEqual([false, false]);
  });
});
