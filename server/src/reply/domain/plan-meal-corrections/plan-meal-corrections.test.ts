import { beforeEach, describe, expect, test } from "vitest";
import { type RecordId, recordIdSchema } from "../../../domain/record-id";
import type { MealCorrection } from "../../../ai-utterance/domain/meal-correction";
import type { CorrectableMeal } from "../correctable-meal";
import type { MealCorrectionAnswer } from "../meal-correction-answer";
import { planMealCorrections } from "./index";

const id = (n: number): RecordId =>
  recordIdSchema.parse(`00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`);

const ingredient = (number: number, name: string, value: number, unit = "g", gramsPerUnit = 1) => ({
  number,
  ingredientId: id(number),
  name,
  quantity: { value, unit, gramsPerUnit },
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
        removal: "after_confirmation",
        dishes: [
          {
            number: 1,
            dishId: id(1),
            name: "カレーライス",
            quantity: { value: 1, unit: "人前", gramsPerUnit: 380 },
            isShopPublished: false,
            ingredients: [ingredient(2, "ご飯", 200), ingredient(3, "カレー", 180)],
          },
          {
            number: 4,
            dishId: id(4),
            name: "ポテトサラダ",
            quantity: { value: 1, unit: "皿", gramsPerUnit: 60 },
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
        removal: "after_confirmation",
        dishes: [
          {
            number: 6,
            dishId: id(6),
            name: "クッキー",
            quantity: { value: 1, unit: "袋", gramsPerUnit: 40 },
            isShopPublished: false,
            ingredients: [ingredient(7, "クッキー", 3, "枚", 10), ingredient(8, "ジャム", 10)],
          },
        ],
        dishVersions: [{ dishId: id(6), version: 1 }],
      },
    ];
  });

  const plan = (answers: MealCorrectionAnswer[]) => planMealCorrections(meals, answers);

  const planWithRemoval = (
    removal: CorrectableMeal["removal"],
    answers: readonly MealCorrectionAnswer[],
  ) =>
    planMealCorrections(
      meals.map((meal) => ({ ...meal, removal })),
      answers,
    );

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
        { number: 2, name: "ご飯", change: "set", quantity: 250, unit: "g" },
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

  describe("量を、記録と違う単位で答えたとき", () => {
    test("重さなら、1単位あたりの g で割って、記録の単位の量に直すこと", () => {
      expect(planned([setTo(7, "クッキー", 15, "g")])).toMatchObject([
        { fromQuantity: 3, toQuantity: 1.5, unit: "枚" },
      ]);
    });

    test("料理の重さなら、材料の g の合計で割って、記録の単位の量に直すこと", () => {
      expect(planned([setTo(1, "カレーライス", 190, "g")])).toEqual([curryToHalf]);
    });

    test("ml なら、同じ数の g と数えること", () => {
      expect(planned([setTo(3, "カレー", 100, "ml")])).toMatchObject([
        { toQuantity: 100, unit: "g" },
      ]);
      expect(planned([setTo(7, "クッキー", 15, "ml")])).toMatchObject([
        { toQuantity: 1.5, unit: "枚" },
      ]);
    });

    test("kg なら、1000 倍の g と数えること", () => {
      expect(planned([setTo(2, "ご飯", 0.05, "kg")])).toMatchObject([
        { toQuantity: 50, unit: "g" },
      ]);
    });

    test("全角・大文字・前後の空白だけが違う単位なら、同じ単位とみなすこと", () => {
      expect(planned([setTo(2, "ご飯", 50, " Ｇ")])).toMatchObject([{ toQuantity: 50, unit: "g" }]);
    });

    test("記録の単位に直せない単位があれば、ほかに当てられる直しがあっても失敗にすること", () => {
      expect(
        plan([
          { number: 4, name: "ポテトサラダ", change: "multiply", numerator: 1, denominator: 2 },
          setTo(2, "ご飯", 1, "膳"),
        ]),
      ).toBeFailure((error) => {
        expect(error.name).toBe("InconvertibleCorrectionUnitError");
      });
    });

    test("記録に重さが無ければ、g の答えを失敗にすること", () => {
      meals = meals.map((meal) => ({
        ...meal,
        dishes: meal.dishes.map((dish) => ({
          ...dish,
          quantity: { ...dish.quantity, gramsPerUnit: 0 },
        })),
      }));

      expect(plan([setTo(1, "カレーライス", 190, "g")])).toBeFailure((error) => {
        expect(error.name).toBe("InconvertibleCorrectionUnitError");
      });
    });

    test("0 なら、どの単位でも削除にすること", () => {
      expect(planned([setTo(2, "ご飯", 0, "膳")]).map(({ type }) => type)).toEqual([
        "ingredient_deletion",
      ]);
    });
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
        { number: 2, name: "ご飯", change: "set", quantity: 50, unit: "g" },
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
      setIngredient = { ...onlyIngredient, change: "set", quantity: 0.5, unit: "食" };
      remove = { ...dish, change: "remove" };
      meals = [
        {
          mealId: id(100),
          day: "today",
          eatenAt: "2026-10-10T12:20",
          removal: "after_confirmation",
          dishes: [
            {
              ...dish,
              dishId: id(1),
              quantity: { value: 1, unit: "食", gramsPerUnit: 0 },
              isShopPublished: true,
              ingredients: [ingredient(2, "見本丼 並盛", 1, "食", 0)],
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
        { number: 2, name: "ご飯", change: "set", quantity: 200, unit: "g" },
        { number: 8, name: "ジャム", change: "set", quantity: 5, unit: "g" },
      ]),
    ).toBeSuccess(({ answeredMeals }) => {
      expect(answeredMeals.map(({ mealId }) => mealId)).toEqual([id(100), id(101)]);
    });
    expect(
      plan([{ number: 2, name: "ご飯", change: "set", quantity: 200, unit: "g" }]),
    ).toBeSuccess(({ answeredMeals }) => {
      expect(answeredMeals.map(({ mealId }) => mealId)).toEqual([id(100)]);
    });
  });

  test("料理の材料が全部削除なら、料理の削除にすること", () => {
    expect(
      planned([
        { number: 2, name: "ご飯", change: "remove" },
        { number: 3, name: "カレー", change: "set", quantity: 0, unit: "g" },
      ]),
    ).toEqual([{ type: "dish_deletion", mealId: id(100), dishId: id(1), name: "カレーライス" }]);
  });

  describe("食事の料理が全部消える削除", () => {
    let removeEveryDish: MealCorrectionAnswer[];
    let removeJam: MealCorrectionAnswer;
    beforeEach(() => {
      removeEveryDish = [
        { number: 1, name: "カレーライス", change: "remove" },
        { number: 5, name: "じゃがいも", change: "remove" },
      ];
      removeJam = { number: 8, name: "ジャム", change: "remove" };
    });

    test("すぐ消せる食事なら、料理の削除でなく食事の削除にし、ほかの食事の直しは残すこと", () => {
      expect(planWithRemoval("immediate", [...removeEveryDish, removeJam])).toBeSuccess(
        ({ corrections, removedMealIds, answeredMeals }) => {
          expect(corrections.map(({ type, mealId }) => ({ type, mealId }))).toEqual([
            { type: "ingredient_deletion", mealId: id(101) },
          ]);
          expect(removedMealIds).toEqual([id(100)]);
          expect(answeredMeals.map(({ mealId }) => mealId)).toEqual([id(100), id(101)]);
        },
      );
    });

    test("消していいか確かめた食事なら、食事の削除にすること", () => {
      expect(planWithRemoval("confirmed", removeEveryDish)).toBeSuccess(
        ({ corrections, removedMealIds }) => {
          expect(corrections).toEqual([]);
          expect(removedMealIds).toEqual([id(100)]);
        },
      );
    });

    test("まだ確かめていない食事なら、ほかの食事の直しがあっても失敗にすること", () => {
      expect(planWithRemoval("after_confirmation", [...removeEveryDish, removeJam])).toBeFailure(
        (error) => {
          expect(error.name).toBe("UnconfirmedMealRemovalError");
        },
      );
    });
  });

  describe("直しにできない答え", () => {
    test("ほかに当てられる直しがあれば、捨てて残りを直しにすること", () => {
      expect(
        planned([
          { number: 1, name: "カレーライス", change: "multiply", numerator: 1, denominator: 2 },
          { number: 5, name: "じゃがいも", change: "set", quantity: -1, unit: "g" },
        ]),
      ).toEqual([curryToHalf]);
    });

    test("今と同じ量だけなら、直しの無い成功にすること", () => {
      expect(
        planned([{ number: 1, name: "カレーライス", change: "set", quantity: 1, unit: "人前" }]),
      ).toEqual([]);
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
      expect(
        plan([{ number: 1, name: "カレーライス", change: "set", quantity: -1, unit: "人前" }]),
      ).toBeFailure(expectUnacceptable);
    });

    test("丸めて 0 になる量をだけなら、失敗にすること", () => {
      expect(
        plan([{ number: 1, name: "カレーライス", change: "set", quantity: 0.004, unit: "人前" }]),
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

const setTo = (
  number: number,
  name: string,
  quantity: number,
  unit: string,
): MealCorrectionAnswer => ({ number, name, change: "set", quantity, unit });

const expectUnacceptable = (error: { name: string }) => {
  expect(error.name).toBe("UnacceptableMealCorrectionsError");
};
