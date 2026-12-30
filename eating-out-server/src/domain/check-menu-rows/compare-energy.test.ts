import { describe, expect, test } from "vitest";
import { compareEnergy } from "./index";
import { createRow } from "./testing/check-table";

describe("kcal と、ほかの栄養から計算した kcal の比べ方", () => {
  test("酒は、計算した値が足りなくても、読み違いとみないこと", () => {
    expect([
      isMisread({ kcal: 150, protein: 1, fat: 0, carbohydrate: 12 }),
      isMisread({ kcal: 300, protein: 2, fat: 0, carbohydrate: 24 }),
      isMisread({ kcal: 120, protein: 0.1, fat: 0.1, carbohydrate: 10 }),
      isMisread({ kcal: 200, protein: 1, fat: 0, carbohydrate: 8 }),
      isMisread({ kcal: 100, protein: 0, fat: 0, carbohydrate: 0 }),
    ]).toEqual([false, false, false, false, false]);
  });

  test("飯や麺の kcal が大きすぎれば、酒とみずに、読み違いとみること", () => {
    expect([
      isMisread({ kcal: 520, protein: 4, fat: 0.5, carbohydrate: 55 }),
      isMisread({ kcal: 750, protein: 10, fat: 2, carbohydrate: 60 }),
      isMisread({ kcal: 312, protein: 2.5, fat: 0.3, carbohydrate: 37 }),
    ]).toEqual([true, true, true]);
  });

  test("飯や麺の kcal が合っていれば、読み違いとみないこと", () => {
    expect(isMisread({ kcal: 240, protein: 4, fat: 0.5, carbohydrate: 55 })).toBe(false);
  });
});

const isMisread = (
  values: Record<"kcal" | "protein" | "fat" | "carbohydrate", number>,
): boolean | undefined => compareEnergy(createRow(values))?.isMisread;
