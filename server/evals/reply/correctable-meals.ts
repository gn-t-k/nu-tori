import { recordIdSchema } from "../../src/domain/record-id";
import type { CorrectableMeal } from "../../src/reply/domain/correctable-meal";
import { evalMealId } from "./eval-meal-id";

type Dish = readonly [name: string, value: number, unit: string];

type Ingredient = Dish | readonly [...Dish, gramsPerUnit: number];

type Meal = Pick<CorrectableMeal, "mealId" | "day" | "eatenAt"> & {
  removal?: CorrectableMeal["removal"];
  dishes: readonly { dish: Dish; ingredients: readonly Ingredient[] }[];
};

const numbered = (meals: readonly Meal[]): CorrectableMeal[] => {
  let lastNumber = 0;
  const next = () => {
    lastNumber += 1;
    return {
      number: lastNumber,
      id: recordIdSchema.parse(
        `5a0e8c1d-2f47-4b9a-8d3e-${lastNumber.toString().padStart(12, "0")}`,
      ),
    };
  };
  return meals.map(({ dishes: quantifiedDishes, removal = "after_confirmation", ...meal }) => {
    const dishes = quantifiedDishes.map(({ dish: [name, value, unit], ingredients }) => {
      const { number, id: dishId } = next();
      return {
        number,
        dishId,
        name,
        quantity: {
          value,
          unit,
          gramsPerUnit:
            ingredients.reduce((sum, [, amount, , grams = 1]) => sum + amount * grams, 0) / value,
        },
        isShopPublished: false,
        ingredients: ingredients.map(
          ([ingredientName, ingredientValue, ingredientUnit, gramsPerUnit = 1]) => {
            const { number: ingredientNumber, id: ingredientId } = next();
            return {
              number: ingredientNumber,
              ingredientId,
              name: ingredientName,
              quantity: { value: ingredientValue, unit: ingredientUnit, gramsPerUnit },
            };
          },
        ),
      };
    });
    return {
      ...meal,
      removal,
      dishes,
      dishVersions: dishes.map(({ dishId }) => ({ dishId, version: 1 })),
    };
  });
};

const richDay: readonly CorrectableMeal[] = numbered([
  {
    mealId: evalMealId(104),
    day: "yesterday",
    eatenAt: "2026-10-09T07:50",
    dishes: [
      { dish: ["ヨーグルト", 1, "個"], ingredients: [["ヨーグルト", 100, "g"]] },
      { dish: ["バナナ", 1, "本"], ingredients: [["バナナ", 100, "g"]] },
    ],
  },
  {
    mealId: evalMealId(102),
    day: "yesterday",
    eatenAt: "2026-10-09T12:30",
    dishes: [
      {
        dish: ["親子丼", 1, "人前"],
        ingredients: [
          ["ご飯", 200, "g"],
          ["鶏もも肉", 80, "g"],
          ["卵", 1.5, "個", 50],
        ],
      },
    ],
  },
  {
    mealId: evalMealId(103),
    day: "yesterday",
    eatenAt: "2026-10-09T19:30",
    dishes: [
      {
        dish: ["醤油ラーメン", 1, "杯"],
        ingredients: [
          ["中華麺", 220, "g"],
          ["スープ", 350, "g"],
          ["チャーシュー", 2, "枚", 15],
        ],
      },
    ],
  },
  {
    mealId: evalMealId(111),
    day: "today",
    eatenAt: "2026-10-10T07:45",
    dishes: [
      {
        dish: ["納豆ごはん", 1, "杯"],
        ingredients: [
          ["ご飯", 1, "膳", 160],
          ["納豆", 1, "パック", 45],
        ],
      },
      {
        dish: ["豆腐とわかめの味噌汁", 1, "杯"],
        ingredients: [
          ["豆腐", 40, "g"],
          ["みそ", 12, "g"],
        ],
      },
    ],
  },
  {
    mealId: evalMealId(112),
    day: "today",
    eatenAt: "2026-10-10T12:40",
    dishes: [
      {
        dish: ["鶏むね肉のサラダ", 1, "皿"],
        ingredients: [
          ["鶏むね肉", 100, "g"],
          ["レタス", 60, "g"],
          ["ドレッシング", 15, "g"],
        ],
      },
      {
        dish: ["鮭おにぎり", 1, "個"],
        ingredients: [
          ["ご飯", 100, "g"],
          ["鮭", 15, "g"],
        ],
      },
    ],
  },
  {
    mealId: evalMealId(113),
    day: "today",
    eatenAt: "2026-10-10T15:20",
    dishes: [{ dish: ["プロテインバー", 1, "本"], ingredients: [["プロテインバー", 1, "本", 45]] }],
  },
  {
    mealId: evalMealId(114),
    day: "today",
    eatenAt: "2026-10-10T19:10",
    dishes: [
      {
        dish: ["鮭の塩焼き定食", 1, "食"],
        ingredients: [
          ["ご飯", 180, "g"],
          ["塩鮭", 80, "g"],
          ["みそ汁", 180, "g"],
        ],
      },
    ],
  },
]);

const sparseDay: readonly CorrectableMeal[] = numbered([
  {
    mealId: evalMealId(211),
    day: "today",
    eatenAt: "2026-10-10T08:30",
    dishes: [
      {
        dish: ["カフェラテ", 1, "杯"],
        ingredients: [
          ["牛乳", 180, "g"],
          ["コーヒー", 60, "g"],
        ],
      },
    ],
  },
]);

export const correctableMeals = { richDay, sparseDay };
