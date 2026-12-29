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
  mealId: id(100),
  dishId: id(1),
  name: "カレーライス",
  unit: "人前",
  fromQuantity: 1,
  toQuantity: 0.5,
};

describe("返事の答えから、食事の直しを作る", () => {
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
            isShopPublished: false,
            ingredients: [ingredient(2, "ご飯", 200), ingredient(3, "カレー", 180)],
          },
          {
            number: 4,
            dishId: id(4),
            name: "ポテトサラダ",
            quantity: { value: 1, unit: "皿" },
            isShopPublished: false,
            ingredients: [ingredient(5, "じゃがいも", 60)],
          },
        ],
        dishVersions: [id(1), id(4)].map((dishId) => ({ dishId, version: 1 })),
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
            quantity: { value: 1, unit: "袋" },
            isShopPublished: false,
            ingredients: [ingredient(7, "クッキー", 3, "枚"), ingredient(8, "ジャム", 10)],
          },
        ],
        dishVersions: [{ dishId: id(6), version: 1 }],
      },
    ];
  });

  const plan = (answers: MealCorrectionAnswer[]) => planMealCorrections(meals, answers);

  const planned = (answers: MealCorrectionAnswer[]): readonly MealCorrection[] => {
    let corrections: readonly MealCorrection[] = [];
    expect(plan(answers)).toBeSuccess((value) => {
      ({ corrections } = value);
    });
    return corrections;
  };

  const plannedChanges = (answers: MealCorrectionAnswer[]) =>
    planned(answers).map((correction) =>
      "toQuantity" in correction ? `${correction.type} ${correction.toQuantity}` : correction.type,
    );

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
        mealId: id(100),
        dishId: id(1),
        dishName: "カレーライス",
        ingredientId: id(2),
        name: "ご飯",
        unit: "g",
        fromQuantity: 200,
        toQuantity: 250,
      },
      {
        type: "dish_name",
        mealId: id(100),
        dishId: id(4),
        name: "ポテトサラダ",
        toName: "マカロニサラダ",
      },
      {
        type: "ingredient_deletion",
        mealId: id(101),
        dishId: id(6),
        dishName: "クッキー",
        ingredientId: id(7),
        name: "クッキー",
      },
    ]);
    expect(planned([{ number: 4, name: "ポテトサラダ", change: "remove" }])).toEqual([
      { type: "dish_deletion", mealId: id(100), dishId: id(4), name: "ポテトサラダ" },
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

  describe("同じ料理の名前と量の両方を答えたとき", () => {
    let rename: Extract<MealCorrectionAnswer, { change: "rename" }>;
    let halve: MealCorrectionAnswer;
    beforeEach(() => {
      rename = {
        number: 1,
        name: "カレーライス",
        change: "rename",
        toName: "ハヤシライス",
      };
      halve = {
        number: 1,
        name: "カレーライス",
        change: "multiply",
        numerator: 1,
        denominator: 2,
      };
    });

    test("並びによらず、名前だけを直しにすること", () => {
      const renamed = [
        {
          type: "dish_name",
          mealId: id(100),
          dishId: id(1),
          name: "カレーライス",
          toName: "ハヤシライス",
        },
      ];

      expect(planned([rename, halve])).toEqual(renamed);
      expect(planned([halve, rename])).toEqual(renamed);
    });

    test("名前が今と同じなら、量を直しにすること", () => {
      expect(planned([{ ...rename, toName: "カレーライス" }, halve])).toEqual([curryToHalf]);
    });
  });

  describe("お店の公表値の料理の名前と量の両方を答えたとき", () => {
    let rename: MealCorrectionAnswer;
    let halve: MealCorrectionAnswer;
    let halveIngredient: MealCorrectionAnswer;
    let setIngredient: MealCorrectionAnswer;
    let remove: MealCorrectionAnswer;
    beforeEach(() => {
      const dish = { number: 1, name: "見本丼 並盛（見本屋）" };
      const onlyIngredient = { number: 2, name: "見本丼 並盛" };
      rename = { ...dish, change: "rename", toName: "見本丼 大盛（見本屋）" };
      halve = { ...dish, change: "multiply", numerator: 1, denominator: 2 };
      halveIngredient = { ...onlyIngredient, change: "multiply", numerator: 1, denominator: 2 };
      setIngredient = { ...onlyIngredient, change: "set", quantity: 0.5 };
      remove = { ...dish, change: "remove" };
      meals = [
        {
          mealId: id(100),
          day: "today",
          eatenAt: "2026-10-10T12:20",
          dishes: [
            {
              ...dish,
              dishId: id(1),
              quantity: { value: 1, unit: "食" },
              isShopPublished: true,
              ingredients: [ingredient(2, "見本丼 並盛", 1, "食")],
            },
          ],
          dishVersions: [id(1), id(9)].map((dishId) => ({ dishId, version: 1 })),
        },
      ];
    });

    test("並びによらず、量を直してから名前を直すこと", () => {
      expect(plannedChanges([rename, halve])).toEqual(["dish_quantity 0.5", "dish_name"]);
      expect(plannedChanges([halve, rename])).toEqual(["dish_quantity 0.5", "dish_name"]);
    });

    test("量を材料のほうで答えても、量も直すこと", () => {
      expect(plannedChanges([rename, halveIngredient])).toEqual(["dish_quantity 0.5", "dish_name"]);
      expect(plannedChanges([rename, setIngredient])).toEqual([
        "ingredient_quantity 0.5",
        "dish_name",
      ]);
    });

    test("消す直しも答えていれば、名前だけを直すこと", () => {
      expect(plannedChanges([rename, remove])).toEqual(["dish_name"]);
    });
  });

  test("一覧に無い料理のある食事なら、一覧の料理が全部消える削除も直しにすること", () => {
    meals = meals.map((meal) => ({
      ...meal,
      dishVersions: [...meal.dishVersions, { dishId: id(99), version: 1 }],
    }));

    expect(
      planned([{ number: 6, name: "クッキー", change: "remove" }]).map(({ type }) => type),
    ).toEqual(["dish_deletion"]);
  });

  test("直しが残らない食事も含めて、答えに出た食事だけを返すこと", () => {
    expect(
      plan([
        { number: 2, name: "ご飯", change: "set", quantity: 200 },
        { number: 8, name: "ジャム", change: "set", quantity: 5 },
      ]),
    ).toBeSuccess(({ answeredMeals }) => {
      expect(answeredMeals.map(({ mealId }) => mealId)).toEqual([id(100), id(101)]);
    });
    expect(plan([{ number: 2, name: "ご飯", change: "set", quantity: 200 }])).toBeSuccess(
      ({ answeredMeals }) => {
        expect(answeredMeals.map(({ mealId }) => mealId)).toEqual([id(100)]);
      },
    );
  });

  test("料理の材料が全部削除なら、料理の削除にすること", () => {
    expect(
      planned([
        { number: 2, name: "ご飯", change: "remove" },
        { number: 3, name: "カレー", change: "set", quantity: 0 },
      ]),
    ).toEqual([{ type: "dish_deletion", mealId: id(100), dishId: id(1), name: "カレーライス" }]);
  });

  test("食事の料理が全部消える削除を捨て、ほかの食事の直しは残すこと", () => {
    expect(
      planned([
        { number: 1, name: "カレーライス", change: "remove" },
        { number: 5, name: "じゃがいも", change: "remove" },
        { number: 8, name: "ジャム", change: "remove" },
      ]),
    ).toEqual([
      {
        type: "ingredient_deletion",
        mealId: id(101),
        dishId: id(6),
        dishName: "クッキー",
        ingredientId: id(8),
        name: "ジャム",
      },
    ]);
  });

  describe("直しにできない答え", () => {
    test("ほかに当てられる直しがあれば、捨てて残りを直しにすること", () => {
      expect(
        planned([
          { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
          { number: 5, name: "じゃがいも", change: "set", quantity: -1 },
        ]),
      ).toEqual([curryToHalf]);
    });

    test("食事の料理が全部消える削除だけなら、失敗にすること", () => {
      expect(
        plan([
          { number: 1, name: "カレーライス", change: "remove" },
          { number: 4, name: "ポテトサラダ", change: "remove" },
        ]),
      ).toBeFailure(expectUnacceptable);
    });

    test("今と同じ量だけなら、直しの無い成功にすること", () => {
      expect(planned([{ number: 1, name: "カレーライス", change: "set", quantity: 1 }])).toEqual(
        [],
      );
    });

    test("今と同じ名前だけなら、直しの無い成功にすること", () => {
      expect(
        planned([{ number: 1, name: "カレーライス", change: "rename", toName: "カレーライス" }]),
      ).toEqual([]);
    });

    test("丸めると今と同じになる分数だけなら、失敗にすること", () => {
      expect(
        plan([
          {
            number: 1,
            name: "カレーライス",
            change: "multiply",
            numerator: 1001,
            denominator: 1000,
          },
        ]),
      ).toBeFailure(expectUnacceptable);
    });

    test("空の名前をだけなら、失敗にすること", () => {
      expect(
        plan([{ number: 1, name: "カレーライス", change: "rename", toName: " " }]),
      ).toBeFailure(expectUnacceptable);
    });

    test("101 文字の名前をだけなら、失敗にすること", () => {
      expect(
        plan([{ number: 1, name: "カレーライス", change: "rename", toName: "あ".repeat(101) }]),
      ).toBeFailure(expectUnacceptable);
    });

    test("材料の名前をだけなら、失敗にすること", () => {
      expect(plan([{ number: 2, name: "ご飯", change: "rename", toName: "玄米" }])).toBeFailure(
        expectUnacceptable,
      );
    });

    test("負の量をだけなら、失敗にすること", () => {
      expect(plan([{ number: 1, name: "カレーライス", change: "set", quantity: -1 }])).toBeFailure(
        expectUnacceptable,
      );
    });

    test("丸めて 0 になる量をだけなら、失敗にすること", () => {
      expect(
        plan([{ number: 1, name: "カレーライス", change: "set", quantity: 0.004 }]),
      ).toBeFailure(expectUnacceptable);
    });

    test("分母が 0 の分数をだけなら、失敗にすること", () => {
      expect(
        plan([
          { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 0 },
        ]),
      ).toBeFailure(expectUnacceptable);
    });

    test("分母も分子も負の分数をだけなら、失敗にすること", () => {
      expect(
        plan([
          { number: 1, name: "カレーライス", change: "multiply", numerator: -1, denominator: -2 },
        ]),
      ).toBeFailure(expectUnacceptable);
    });
  });
});

const expectUnacceptable = (error: { name: string }) => {
  expect(error.name).toBe("UnacceptableMealCorrectionsError");
};
