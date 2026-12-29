import { describe, expect, test } from "vitest";
import { generateRecordId } from "../../domain/record-id";
import type { MealContents } from "../../meal/domain/meal-contents";
import { toRecordedEnergyIntakes } from "./to-recorded-energy-intakes";

describe("食事の中身から、日ごとのカロリーを出す", () => {
  test("材料を足す推定だけが通らなかった料理のある日も、数えること", () => {
    expect(toRecordedEnergyIntakes([lunchOf([dishWithFailedAddition])])).toEqual([
      { calendarDay: "2026-09-01", kcal: 500, kcalOfMainSlots: { 昼: 500 } },
    ]);
  });

  test("推定し直して料理なしになった料理のある日も、数えること", () => {
    expect(toRecordedEnergyIntakes([lunchOf([estimatedDish, dishFoundToBeNone])])).toEqual([
      { calendarDay: "2026-09-01", kcal: 500, kcalOfMainSlots: { 昼: 500 } },
    ]);
  });

  test("推定し直しができなかった料理のある日は、数えないこと", () => {
    expect(toRecordedEnergyIntakes([lunchOf([estimatedDish, dishFailedToReestimate])])).toEqual([]);
  });
});

const lunchOf = (dishes: MealContents["dishes"]): MealContents => ({
  meal: {
    id: generateRecordId(),
    eatenAt: new Date("2026-09-01T03:00:00Z"),
    eatenAtUtcOffsetSeconds: 9 * 60 * 60,
    sentAt: new Date("2026-09-01T03:00:00Z"),
    sentTimeZone: "Asia/Tokyo",
    entryMethod: "captured",
    photoIds: [],
    sentTextId: undefined,
  },
  estimation: "settled",
  dishes,
});

const dishId = generateRecordId();

const estimatedDish: MealContents["dishes"][number] = {
  dish: {
    id: dishId,
    mealId: generateRecordId(),
    name: "定食",
    quantity: undefined,
    positionInMeal: 0,
    version: 1,
  },
  ingredients: [
    {
      id: generateRecordId(),
      dishId,
      name: "ご飯",
      quantity: 100,
      quantitySource: "estimated",
      unit: "g",
      edibleGramsPerUnit: 1,
      positionInDish: 0,
      addedByUser: false,
      nutrientSource: { type: "estimated" },
      nutrients: { energy_kcal: 500 },
    },
  ],
  keepsOnlyAddedIngredients: false,
  hasFailedEstimation: false,
  hasFailedReestimation: false,
};

const dishWithFailedAddition = { ...estimatedDish, hasFailedEstimation: true };

const dishFoundToBeNone = { ...estimatedDish, ingredients: [], hasFailedEstimation: true };

const dishFailedToReestimate = { ...dishFoundToBeNone, hasFailedReestimation: true };
