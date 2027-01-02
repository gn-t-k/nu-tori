import { beforeEach, describe, expect, test } from "vitest";
import type { DaySituationSourceMeal } from "../../../day-situation/domain";
import { addDays } from "../../../domain/add-days";
import { decideMealFeedback } from "./index";
import {
  buildMealFeedbackSource as build,
  type MealFeedbackSourceOverrides,
} from "./testing/build-meal-feedback-source";

const today = "2026-10-16";

const decide = (
  meals: readonly DaySituationSourceMeal[],
  overrides: MealFeedbackSourceOverrides = {},
) => decideMealFeedback(build.source(meals, overrides));

const kcalMeal = (day: string, localTime: string, energyKcal: number) =>
  build.meal(day, localTime, [build.dish(`${energyKcal} kcal の料理`, [energyKcal, 20, 10, 50])]);

const pastNattoAndSoba = () => [
  mealOf("2026-10-14", "19:30", ["納豆"], 299),
  mealOf("2026-10-15", "19:30", ["納豆"], 299),
  mealOf("2026-10-14", "12:20", ["ざるそば"], 300),
  mealOf("2026-10-15", "12:20", ["ざるそば"], 300),
  kcalMeal("2026-10-14", "20:00", 500),
  kcalMeal("2026-10-15", "20:00", 501),
];

const mealOf = (day: string, localTime: string, names: readonly string[], energyKcal = 500) =>
  build.meal(
    day,
    localTime,
    names.map((name) => build.dish(name, [energyKcal, 30, 10, 60])),
  );

const usualNames = (decided: ReturnType<typeof decide>) =>
  decided?.upcoming?.usualDishes.map(({ name }) => name);

describe("食後のひとことを決める", () => {
  describe("カロリーが目安をはっきり超えた日", () => {
    test("目安をちょうど1割超えただけの日は数えず、それより多ければ数えること", () => {
      const decided = [2090, 2091].map((energyKcal) =>
        decide([kcalMeal(today, "19:30", energyKcal)]),
      );

      expect(decided.map((request) => request?.energyOverGuide)).toEqual([
        { isOverToday: false, dayCount: 0, consecutiveDayCount: 0 },
        { isOverToday: true, dayCount: 1, consecutiveDayCount: 1 },
      ]);
    });

    test("今日も超えていれば、今日までに続いた日数を数え、あいだの空いた日は続きに入れないこと", () => {
      const decided = decide([
        kcalMeal("2026-10-12", "19:30", 2200),
        kcalMeal("2026-10-13", "19:30", 1900),
        kcalMeal("2026-10-14", "19:30", 2200),
        kcalMeal("2026-10-15", "19:30", 2200),
        kcalMeal(today, "19:30", 2200),
      ]);

      expect(decided?.energyOverGuide).toEqual({
        isOverToday: true,
        dayCount: 4,
        consecutiveDayCount: 3,
      });
    });

    describe("昨日だけ、1日の目安が今日より多かったとき", () => {
      let decided: ReturnType<typeof decide>;
      beforeEach(() => {
        decided = decide(
          [
            kcalMeal("2026-10-14", "19:30", 2200),
            kcalMeal("2026-10-15", "19:30", 2200),
            kcalMeal(today, "19:30", 1900),
          ],
          {
            pastDailyGuides: new Map([
              ["2026-10-15", { energyKcal: 2200, protein: 110, fat: 55, carbohydrate: 316 }],
            ]),
          },
        );
      });

      test("昨日の量を、昨日の目安と比べること", () => {
        expect(decided?.recentDaysNewestFirst.map(({ guide }) => guide?.energyKcal)).toEqual([
          2200, 1900,
        ]);
        expect(decided?.energyOverGuide).toEqual({
          isOverToday: false,
          dayCount: 1,
          consecutiveDayCount: 0,
        });
      });
    });

    test("今日がまだ超えていなければ、昨日までに続いた日数を数えること", () => {
      const decided = decide([
        kcalMeal("2026-10-14", "19:30", 2200),
        kcalMeal("2026-10-15", "19:30", 2200),
        kcalMeal(today, "07:30", 300),
      ]);

      expect(decided?.energyOverGuide).toEqual({
        isOverToday: false,
        dayCount: 2,
        consecutiveDayCount: 2,
      });
    });

    test("記録の無い日と、合計の出せない日で、続きを切ること", () => {
      const decided = [[], [build.meal("2026-10-15", "19:30", undefined)]].map((yesterdayMeals) =>
        decide([
          kcalMeal("2026-10-14", "19:30", 2200),
          ...yesterdayMeals,
          kcalMeal(today, "19:30", 2200),
        ]),
      );

      expect(decided.map((request) => request?.energyOverGuide?.consecutiveDayCount)).toEqual([
        1, 1,
      ]);
    });

    test("今日を入れて7日より前の日は、数えないこと", () => {
      const overDays = Array.from({ length: 8 }, (_, index) =>
        kcalMeal(addDays(today, index - 7), "19:30", 2200),
      );

      expect(decide(overDays)?.energyOverGuide).toEqual({
        isOverToday: true,
        dayCount: 7,
        consecutiveDayCount: 7,
      });
    });

    test("1日の目安が無いか、今日の合計が出せなければ、数えないこと", () => {
      const decided = [
        decide([kcalMeal(today, "12:20", 2000)], { dailyGuide: undefined }),
        decide([build.meal(today, "07:30", undefined), kcalMeal(today, "12:20", 2000)]),
        decide([
          build.meal(today, "12:20", [
            build.dish("から揚げ弁当", [2000, 30, 50, 80]),
            build.unknownDish("スープ"),
          ]),
        ]),
      ];

      expect(
        decided.map((request) => ({
          energyOverGuide: request?.energyOverGuide,
          dayEnergyKcal: request?.dayTotal?.energyKcal,
        })),
      ).toEqual([
        { energyOverGuide: undefined, dayEnergyKcal: 2000 },
        { energyOverGuide: undefined, dayEnergyKcal: undefined },
        { energyOverGuide: undefined, dayEnergyKcal: undefined },
      ]);
    });
  });

  describe("食べてから4時間より後に記録した食事", () => {
    test("このあとの食事を分からないとすること", () => {
      const decided = decide([
        build.meal(today, "12:20", [build.dish("から揚げ弁当", [1800, 30, 60, 80])], {
          recordedAfterMinutes: 241,
        }),
      ]);

      expect(decided).toMatchObject({ upcoming: undefined });
    });

    test("ちょうど4時間なら、すぐ記録した食事と同じに扱うこと", () => {
      const decided = decide([
        build.meal(today, "12:20", [build.dish("から揚げ弁当", [1800, 30, 60, 80])], {
          recordedAfterMinutes: 240,
        }),
      ]);

      expect(decided?.upcoming?.slots).toEqual(["夜"]);
    });
  });

  describe("このあとの食事に使える量", () => {
    test("朝なら、ふだんの昼と夜を合わせた量の8割に1 kcal でも満たなければ、少ないとすること", () => {
      const decided = decide([kcalMeal(today, "07:30", 837)]);

      expect(decided?.upcoming?.energy?.allowance).toBe("less_than_usual");
    });

    test("8割ちょうどなら、ふだんどおりとすること", () => {
      const decided = decide([kcalMeal(today, "07:30", 836)]);

      expect(decided?.upcoming?.energy?.allowance).toBe("as_usual");
    });

    test("昼なら、ふだんの夜の1.5倍に届くまでは、ふだんどおりとすること", () => {
      const decided = decide([kcalMeal(today, "07:30", 300), kcalMeal(today, "12:20", 603)]);

      expect(decided?.upcoming?.energy?.allowance).toBe("as_usual");
    });

    test("ふだんの夜の1.5倍に届いたら、ゆとりをもって足りるとすること", () => {
      const decided = decide([kcalMeal(today, "07:30", 300), kcalMeal(today, "12:20", 602)]);

      expect(decided?.upcoming?.energy?.allowance).toBe("amply_enough");
    });

    test("ふだんの量は、記録が1日分なら目安の35%、2日分なら日ごとの合計の中央値とすること", () => {
      const yesterdayDinner = kcalMeal("2026-10-15", "19:00", 1000);
      const decided = [
        [yesterdayDinner],
        [
          kcalMeal("2026-10-13", "18:00", 600),
          kcalMeal("2026-10-13", "20:00", 200),
          yesterdayDinner,
        ],
      ].map((pastMeals) => decide([...pastMeals, kcalMeal(today, "12:20", 1181)]));

      expect(decided.map((request) => request?.upcoming?.energy?.usualKcal)).toEqual([665, 900]);
    });

    test("2日分の記録がある時間帯は、その中央値を、ふだんの量とすること", () => {
      const decided = decide([
        kcalMeal("2026-10-14", "12:20", 300),
        kcalMeal("2026-10-15", "12:20", 300),
        kcalMeal("2026-10-14", "19:30", 400),
        kcalMeal("2026-10-15", "19:30", 400),
        kcalMeal(today, "07:30", 849),
      ]);

      expect(decided?.upcoming?.energy?.allowance).toBe("amply_enough");
    });

    test("朝の記録が無い昼は、足りていれば分からないとし、少なければ少ないとすること", () => {
      const decided = [300, 1500].map((energyKcal) =>
        decide([kcalMeal(today, "12:20", energyKcal)]),
      );

      expect(decided.map((request) => request?.upcoming?.energy?.allowance)).toEqual([
        "unknown",
        "less_than_usual",
      ]);
    });

    test("目安が無いか、このあとの食事が無いか分からなければ、判断しないこと", () => {
      const decided = [
        decide([kcalMeal(today, "07:30", 300)], { dailyGuide: undefined }),
        decide([kcalMeal(today, "19:30", 300)]),
        decide([
          build.meal(today, "12:20", [build.dish("親子丼", [620, 30, 17, 86])], {
            recordedAfterMinutes: 241,
          }),
        ]),
      ];

      expect(decided.map((request) => request?.upcoming?.energy?.allowance)).toEqual([
        undefined,
        undefined,
        undefined,
      ]);
    });
  });

  describe("いつもの料理", () => {
    test("2回以上食べた料理を、食べた回数の多い順に、いちばん新しい栄養で渡すこと", () => {
      const decided = decide([
        mealOf("2026-10-02", "12:20", ["ざるそば"], 380),
        mealOf("2026-10-08", "19:30", ["親子丼"], 700),
        mealOf("2026-10-10", "19:30", ["親子丼", "冷やっこ"], 650),
        mealOf("2026-10-12", "19:30", ["ざるそば"], 400),
        mealOf("2026-10-14", "12:20", ["親子丼"], 680),
        mealOf(today, "07:30", ["トースト"]),
      ]);

      expect(decided?.upcoming?.usualDishes).toEqual([
        {
          name: "親子丼",
          nutrition: { energyKcal: 680, protein: 30, fat: 10, carbohydrate: 60 },
        },
        {
          name: "ざるそば",
          nutrition: { energyKcal: 400, protein: 30, fat: 10, carbohydrate: 60 },
        },
      ]);
    });

    test("1回の食事に同じ料理が2つあっても、1回と数えること", () => {
      const decided = decide([
        mealOf("2026-10-14", "12:20", ["おにぎり", "おにぎり"]),
        mealOf(today, "07:30", ["トースト"]),
      ]);

      expect(usualNames(decided)).toEqual([]);
    });

    test("朝と間食にしか食べていない料理と、今日もう食べた料理を外すこと", () => {
      const decided = decide([
        mealOf("2026-10-13", "07:30", ["ヨーグルト", "納豆ごはん"]),
        mealOf("2026-10-14", "15:30", ["ヨーグルト"]),
        mealOf("2026-10-14", "19:30", ["納豆ごはん", "親子丼"]),
        mealOf("2026-10-15", "19:30", ["親子丼"]),
        mealOf(today, "12:20", ["親子丼"]),
      ]);

      expect(usualNames(decided)).toEqual(["納豆ごはん"]);
    });

    test("残りのカロリーに収まらない料理を外すこと", () => {
      const decided = decide([
        mealOf("2026-10-13", "12:20", ["カレーライス"], 701),
        mealOf("2026-10-13", "19:30", ["焼き鮭定食"], 700),
        mealOf("2026-10-15", "12:20", ["カレーライス"], 701),
        mealOf("2026-10-15", "19:30", ["焼き鮭定食"], 700),
        mealOf(today, "12:20", ["から揚げ弁当"], 1200),
      ]);

      expect(usualNames(decided)).toEqual(["焼き鮭定食"]);
    });

    test("朝には、残りのカロリーの半分に収まらない料理を外すこと", () => {
      const decided = decide([
        mealOf("2026-10-13", "12:20", ["カレーライス"], 701),
        mealOf("2026-10-13", "19:30", ["焼き鮭定食"], 700),
        mealOf("2026-10-15", "12:20", ["カレーライス"], 701),
        mealOf("2026-10-15", "19:30", ["焼き鮭定食"], 700),
        mealOf(today, "07:30", ["トースト"], 500),
      ]);

      expect(usualNames(decided)).toEqual(["焼き鮭定食"]);
    });

    describe("300 kcal に満たない料理", () => {
      test("このあとの食事に使える量がふだんより少なければ、外すこと", () => {
        const decided = decide([...pastNattoAndSoba(), mealOf(today, "07:30", ["パスタ"], 1100)]);

        expect(decided?.upcoming?.energy?.allowance).toBe("less_than_usual");
        expect(usualNames(decided)).toEqual(["ざるそば"]);
      });

      test("ふだんどおりの量で足りるなら、渡すこと", () => {
        const decided = decide([...pastNattoAndSoba(), mealOf(today, "07:30", ["トースト"])]);

        expect(usualNames(decided)).toEqual(["納豆", "ざるそば"]);
      });
    });

    test("8つまでにすること", () => {
      const names = ["あ", "い", "う", "え", "お", "か", "き", "く", "け"];
      const decided = decide([
        mealOf("2026-10-13", "12:20", names),
        mealOf("2026-10-14", "12:20", names),
        mealOf(today, "07:30", ["トースト"]),
      ]);

      expect(usualNames(decided)).toHaveLength(8);
    });

    test("このあとの食事が無い夜には、渡さないこと", () => {
      const decided = decide([
        mealOf("2026-10-13", "19:30", ["親子丼"]),
        mealOf("2026-10-14", "19:30", ["親子丼"]),
        mealOf(today, "19:30", ["ざるそば"]),
      ]);

      expect(decided).toMatchObject({ upcoming: { slots: [], usualDishes: [] } });
    });
  });

  test("今日の食事と、前の7日の日ごとの食事と合計を渡すこと", () => {
    const ingredientNames = ["ごはん", "鶏もも肉", "卵", "玉ねぎ", "つゆ", "三つ葉", "のり"];
    const decided = decide(
      [
        build.meal("2026-10-08", "12:20", [build.dish("古い料理", [500, 20, 10, 60])]),
        build.meal("2026-10-09", "19:30", [
          build.dish("親子丼", [680, 30, 18, 94], ingredientNames),
        ]),
        build.meal("2026-10-15", "12:20", undefined),
        build.meal(today, "12:20", [build.dish("ざるそば", [380.4, 16, 3, 72], ["そば", "つゆ"])]),
        build.meal(today, "15:30", [build.unknownDish("クッキー")]),
      ],
      { personalNotes: ["えびは食べられない"] },
    );

    expect(decided).toEqual({
      meal: {
        slot: "間食",
        dishes: [{ name: "クッキー", mainIngredients: [], nutrition: undefined }],
        total: undefined,
      },
      earlierMealsToday: [
        {
          slot: "昼",
          dishes: [
            {
              name: "ざるそば",
              mainIngredients: ["そば", "つゆ"],
              nutrition: { energyKcal: 380, protein: 16, fat: 3, carbohydrate: 72 },
            },
          ],
        },
      ],
      unrecordedSlots: ["朝"],
      recentDaysNewestFirst: [
        {
          daysAgo: 1,
          meals: [{ daysAgo: 1, slot: "昼", dishes: undefined }],
          unrecordedSlots: ["朝", "夜"],
          total: undefined,
          guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
        },
        {
          daysAgo: 7,
          meals: [
            {
              daysAgo: 7,
              slot: "夜",
              dishes: [
                {
                  name: "親子丼",
                  nutrition: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
                  ingredientNames,
                },
              ],
            },
          ],
          unrecordedSlots: ["朝", "昼"],
          total: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
          guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
        },
      ],
      goalDirection: "lose",
      restResumesOn: undefined,
      energyOverGuide: undefined,
      dayTotal: undefined,
      guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
      upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
      personalNotes: ["えびは食べられない"],
      previousFeedbacksNewestFirst: [],
    });
  });

  test("今日の合計は、アプリの1日の合計と同じ数になるよう、足してから丸めること", () => {
    const decided = decide([kcalMeal(today, "07:30", 100.4), kcalMeal(today, "12:20", 100.4)]);

    expect(decided?.dayTotal?.energyKcal).toBe(201);
  });

  test("これまでのひとことを、新しい順に10個まで渡すこと", () => {
    const decided = decide([kcalMeal(today, "12:20", 500)], {
      previousFeedbacks: Array.from({ length: 11 }, (_, index) => ({
        calendarDay: "2026-10-15",
        body: `${index + 1}つ目`,
      })),
    });

    expect(decided?.previousFeedbacksNewestFirst.map(({ body }) => body)).toEqual([
      "11つ目",
      "10つ目",
      "9つ目",
      "8つ目",
      "7つ目",
      "6つ目",
      "5つ目",
      "4つ目",
      "3つ目",
      "2つ目",
    ]);
  });

  test("これまでのひとことに何日前かを付け、日をまたいで先の日になったものは今日とすること", () => {
    const decided = decide([kcalMeal(today, "23:50", 500)], {
      previousFeedbacks: [
        { calendarDay: "2026-10-14", body: "おとといのひとこと" },
        { calendarDay: "2026-10-17", body: "0時を過ぎて決めたひとこと" },
      ],
    });

    expect(decided?.previousFeedbacksNewestFirst).toEqual([
      { daysAgo: 0, body: "0時を過ぎて決めたひとこと" },
      { daysAgo: 2, body: "おとといのひとこと" },
    ]);
  });

  describe("出すかどうか", () => {
    test("100 kcal に満たない食事にも出すこと", () => {
      expect(decide([kcalMeal(today, "15:30", 8)])).toMatchObject({
        meal: { slot: "間食" },
      });
    });

    test("何を食べたか分からない食事には、出さないこと", () => {
      expect(decide([build.meal(today, "12:20", undefined)])).toBeUndefined();
    });

    test("その日により後の食事があれば、出さないこと", () => {
      const lunch = kcalMeal(today, "12:20", 500);

      expect(decide([lunch, kcalMeal(today, "15:30", 100)], { mealId: lunch.id })).toBeUndefined();
    });

    test("24時間に10回呼んでいれば出さず、9回なら出すこと", () => {
      const decided = [10, 9].map((callCountInLastDay) =>
        decide([kcalMeal(today, "12:20", 500)], { callCountInLastDay }),
      );

      expect(decided.map((request) => request !== undefined)).toEqual([false, true]);
    });
  });
});
