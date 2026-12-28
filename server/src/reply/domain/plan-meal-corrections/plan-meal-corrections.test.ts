import { beforeEach, describe, expect, test } from "vitest";
import { type RecordId, recordIdSchema } from "../../../domain/record-id";
import type { MealCorrection } from "../../../ai-utterance/domain/meal-correction";
import type { CorrectableMeal } from "../correctable-meal";
import type { MealCorrectionAnswer } from "../meal-correction-answer";
import { planMealCorrections } from "./index";

const id = (n: number): RecordId =>
  recordIdSchema.parse(`00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`);

const ingredient = (number: number, name: string, value: number, unit = "g") => ({
  number,
  ingredientId: id(number),
  name,
  quantity: { value, unit },
});

const curryToHalf: MealCorrection = {
  type: "dish_quantity",
  dishId: id(1),
  name: "カレーライス",
  unit: "人前",
  fromQuantity: 1,
  toQuantity: 0.5,
};

describe("返事の答えから、食事の直し方を作る", () => {
  let meals: CorrectableMeal[];
  beforeEach(() => {
    meals = [
      {
        mealId: id(100),
        day: "today",
        eatenAt: "2026-10-10T12:20",
        dishes: [
          {
            number: 1,
            dishId: id(1),
            name: "カレーライス",
            quantity: { value: 1, unit: "人前" },
            ingredients: [ingredient(2, "ご飯", 200), ingredient(3, "カレー", 180)],
          },
          {
            number: 4,
            dishId: id(4),
            name: "ポテトサラダ",
            quantity: { value: 1, unit: "皿" },
            ingredients: [ingredient(5, "じゃがいも", 60)],
          },
        ],
      },
      {
        mealId: id(101),
        day: "today",
        eatenAt: "2026-10-10T15:00",
        dishes: [
          {
            number: 6,
            dishId: id(6),
            name: "クッキー",
            quantity: undefined,
            ingredients: [ingredient(7, "クッキー", 3, "枚"), ingredient(8, "ジャム", 10)],
          },
        ],
      },
    ];
  });

  const plan = (answers: MealCorrectionAnswer[]) => planMealCorrections(meals, answers);

  const planned = (answers: MealCorrectionAnswer[]): readonly MealCorrection[] => {
    let corrections: readonly MealCorrection[] = [];
    expect(plan(answers)).toBeSuccess((value) => {
      corrections = value;
    });
    return corrections;
  };

  test("料理の分数を、元の量に掛けた量の直しにすること", () => {
    expect(
      planned([
        { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
      ]),
    ).toEqual([curryToHalf]);
  });

  test("掛けた量を小数2桁に丸めること", () => {
    expect(
      planned([
        { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 3 },
      ]),
    ).toEqual([{ ...curryToHalf, toQuantity: 0.33 }]);
  });

  test("材料の量・材料の削除・料理の名前・料理の削除を、それぞれの直しにし、一覧の順に並べること", () => {
    expect(
      planned([
        { number: 7, name: "クッキー", change: "remove" },
        { number: 4, name: "ポテトサラダ", change: "rename", toName: " マカロニサラダ " },
        { number: 2, name: "ご飯", change: "set", quantity: 250 },
      ]),
    ).toEqual([
      {
        type: "ingredient_quantity",
        ingredientId: id(2),
        name: "ご飯",
        unit: "g",
        fromQuantity: 200,
        toQuantity: 250,
      },
      { type: "dish_name", dishId: id(4), name: "ポテトサラダ", toName: "マカロニサラダ" },
      { type: "ingredient_deletion", ingredientId: id(7), name: "クッキー" },
    ]);
    expect(planned([{ number: 4, name: "ポテトサラダ", change: "remove" }])).toEqual([
      { type: "dish_deletion", dishId: id(4), name: "ポテトサラダ" },
    ]);
  });

  test("一覧に無い番号があれば、ほかの直しがあっても失敗にすること", () => {
    expect(
      plan([
        { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
        { number: 99, name: "ご飯", change: "remove" },
      ]),
    ).toBeFailure((error) => {
      expect(error.name).toBe("UnknownMealCorrectionTargetError");
    });
  });

  test("番号と名前が別のものを指していれば、失敗にすること", () => {
    expect(
      plan([{ number: 2, name: "カレー", change: "multiply", numerator: 1, denominator: 2 }]),
    ).toBeFailure((error) => {
      expect(error.name).toBe("UnknownMealCorrectionTargetError");
    });
  });

  test("料理の材料が全部同じ割合の分数なら、料理の量の直しにまとめること", () => {
    expect(
      planned([
        { number: 2, name: "ご飯", change: "multiply", numerator: 1, denominator: 2 },
        { number: 3, name: "カレー", change: "multiply", numerator: 2, denominator: 4 },
      ]),
    ).toEqual([curryToHalf]);
  });

  test("料理の材料の一部だけの分数と、割合の違う分数は、材料の直しのままにすること", () => {
    expect(
      planned([{ number: 2, name: "ご飯", change: "multiply", numerator: 1, denominator: 2 }]).map(
        ({ type }) => type,
      ),
    ).toEqual(["ingredient_quantity"]);
    expect(
      planned([
        { number: 2, name: "ご飯", change: "multiply", numerator: 1, denominator: 2 },
        { number: 3, name: "カレー", change: "multiply", numerator: 1, denominator: 3 },
      ]).map(({ type }) => type),
    ).toEqual(["ingredient_quantity", "ingredient_quantity"]);
  });

  test("量を持たない料理の材料が全部同じ分数なら、材料の直しのままにすること", () => {
    expect(
      planned([
        { number: 7, name: "クッキー", change: "multiply", numerator: 2, denominator: 3 },
        { number: 8, name: "ジャム", change: "multiply", numerator: 2, denominator: 3 },
      ]),
    ).toMatchObject([
      { type: "ingredient_quantity", ingredientId: id(7), toQuantity: 2 },
      { type: "ingredient_quantity", ingredientId: id(8), toQuantity: 6.67 },
    ]);
  });

  test("料理に直しがあれば、その料理の材料の直しを捨てること", () => {
    expect(
      planned([
        { number: 2, name: "ご飯", change: "set", quantity: 50 },
        { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
      ]),
    ).toEqual([curryToHalf]);
  });

  test("同じ対象が2回あれば、先のものだけにすること", () => {
    expect(
      planned([
        { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
        { number: 1, name: "カレーライス", change: "remove" },
      ]),
    ).toEqual([curryToHalf]);
  });

  test("料理の材料が全部削除なら、料理の削除にすること", () => {
    expect(
      planned([
        { number: 2, name: "ご飯", change: "remove" },
        { number: 3, name: "カレー", change: "set", quantity: 0 },
      ]),
    ).toEqual([{ type: "dish_deletion", dishId: id(1), name: "カレーライス" }]);
  });

  test("食事の料理が全部消える削除を捨て、ほかの食事の直しは残すこと", () => {
    expect(
      planned([
        { number: 1, name: "カレーライス", change: "remove" },
        { number: 5, name: "じゃがいも", change: "remove" },
        { number: 8, name: "ジャム", change: "remove" },
      ]),
    ).toEqual([{ type: "ingredient_deletion", ingredientId: id(8), name: "ジャム" }]);
  });

  describe("直しにできない答え", () => {
    test("今と同じ量を捨てること", () => {
      expect(planned([{ number: 1, name: "カレーライス", change: "set", quantity: 1 }])).toEqual(
        [],
      );
    });

    test("今と同じ名前を捨てること", () => {
      expect(
        planned([{ number: 1, name: "カレーライス", change: "rename", toName: "カレーライス" }]),
      ).toEqual([]);
    });

    test("空の名前を捨てること", () => {
      expect(planned([{ number: 1, name: "カレーライス", change: "rename", toName: " " }])).toEqual(
        [],
      );
    });

    test("101 文字の名前を捨てること", () => {
      expect(
        planned([{ number: 1, name: "カレーライス", change: "rename", toName: "あ".repeat(101) }]),
      ).toEqual([]);
    });

    test("材料の名前を捨てること", () => {
      expect(planned([{ number: 2, name: "ご飯", change: "rename", toName: "玄米" }])).toEqual([]);
    });

    test("負の量を捨てること", () => {
      expect(planned([{ number: 1, name: "カレーライス", change: "set", quantity: -1 }])).toEqual(
        [],
      );
    });

    test("丸めて 0 になる量を捨てること", () => {
      expect(
        planned([{ number: 1, name: "カレーライス", change: "set", quantity: 0.004 }]),
      ).toEqual([]);
    });

    test("分母が 0 の分数を捨てること", () => {
      expect(
        planned([
          { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 0 },
        ]),
      ).toEqual([]);
    });

    test("分母も分子も負の分数を捨てること", () => {
      expect(
        planned([
          { number: 1, name: "カレーライス", change: "multiply", numerator: -1, denominator: -2 },
        ]),
      ).toEqual([]);
    });

    test("量を持たない料理の分数を捨てること", () => {
      expect(
        planned([
          { number: 6, name: "クッキー", change: "multiply", numerator: 1, denominator: 2 },
        ]),
      ).toEqual([]);
    });

    test("量を持たない料理の量を捨てること", () => {
      expect(planned([{ number: 6, name: "クッキー", change: "set", quantity: 2 }])).toEqual([]);
    });
  });
});
