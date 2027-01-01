import { beforeEach, describe, expect, test } from "vitest";
import { type ComparedFood, compareWithRemaining } from "./compare-with-remaining";

const dinnerWith = (remainingKcal: number) => ({
  dayTotal: { energyKcal: 2000 - remainingKcal, protein: 60, fat: 30, carbohydrate: 150 },
  guide: { energyKcal: 2000, protein: 100, fat: 60, carbohydrate: 260 },
  upcoming: { slots: ["夜" as const], energy: undefined, usualDishes: [] },
});

const food = (name: string, energyKcal: number) => ({
  name,
  energyKcal,
  proteinG: 20,
  fatG: 10,
  carbohydrateG: 60,
  estimated: true,
});

describe("候補を次の食事に使える量と比べる", () => {
  describe("使える量を超える品、軽い品、冷凍の品、朝食の品を、夜に比べたとき", () => {
    let compared: ComparedFood[];
    beforeEach(() => {
      compared = compareWithRemaining(
        [
          food("カツ丼", 950),
          food("おにぎり", 180),
          food("冷凍パスタ", 450),
          food("朝食プレート", 400),
        ],
        dinnerWith(700),
      );
    });

    test("どの候補も落とさず、収まるかを付けて返すこと", () => {
      expect(
        Object.fromEntries(compared.map(({ name, amount: { fits } }) => [name, fits])),
      ).toEqual({ カツ丼: false, おにぎり: true, 冷凍パスタ: true, 朝食プレート: true });
    });
  });
});
