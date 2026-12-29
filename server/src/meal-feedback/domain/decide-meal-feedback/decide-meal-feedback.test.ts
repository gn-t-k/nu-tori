import { describe, expect, test } from "vitest";
import type { DaySituationSourceMeal } from "../../../day-situation/domain";
import type { MealFeedbackSource } from "../meal-feedback-source";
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

const saidOn = (
  calendarDay: string,
  topic: MealFeedbackSource["previousFeedbacks"][number]["topic"],
) => [{ calendarDay, topic, body: "前のひとこと" }];

const fatLunch = (fat: number, energyKcal = 700) =>
  build.meal(today, "12:20", [build.dish("から揚げ弁当", [energyKcal, 30, fat, 80])]);

const fullDay = (day: string, protein: number) => [
  proteinMeal(day, "07:30", 10),
  proteinMeal(day, "12:20", 30),
  proteinMeal(day, "19:30", protein - 40),
];

const proteinMeal = (day: string, localTime: string, protein: number) =>
  build.meal(day, localTime, [build.dish("料理", [500, protein, 10, 60])]);

const proteinSplitInto = (proteins: readonly number[], localTime = "19:30") =>
  build.meal(
    today,
    localTime,
    proteins.map((protein) => build.dish(`たんぱく質 ${protein} g の料理`, [300, protein, 5, 20])),
  );

const pastNattoAndSoba = () => [
  mealOf("2026-10-14", "19:30", ["納豆"], 299),
  mealOf("2026-10-15", "19:30", ["納豆"], 299),
  mealOf("2026-10-14", "12:20", ["ざるそば"], 300),
  mealOf("2026-10-15", "12:20", ["ざるそば"], 300),
  kcalMeal("2026-10-14", "20:00", 500),
  kcalMeal("2026-10-15", "20:00", 501),
];

const breakfast = () => build.meal(today, "07:30", [build.dish("トースト", [230, 6, 9, 31])]);

const mealOf = (day: string, localTime: string, names: readonly string[], energyKcal = 500) =>
  build.meal(
    day,
    localTime,
    names.map((name) => build.dish(name, [energyKcal, 30, 10, 60])),
  );

const usualNames = (decided: ReturnType<typeof decide>) =>
  decided?.upcoming?.usualDishes.map(({ name }) => name);

describe("食後のひとことを決める", () => {
  describe("先に伝えること", () => {
    describe("昼の食事で、夜に使える分", () => {
      test("ふつうの夜の1食の8割に1 kcal でも満たなければ、少ないと伝えること", () => {
        const decided = decide([kcalMeal(today, "07:30", 400), kcalMeal(today, "12:20", 969)]);

        expect(decided?.priority).toEqual({
          type: "little_energy_left",
          remainingKcal: 531,
          usualDinnerKcal: 665,
        });
      });

      test("ふつうの夜の1食の8割ちょうどなら、伝えないこと", () => {
        const decided = decide([kcalMeal(today, "07:30", 400), kcalMeal(today, "12:20", 968)]);

        expect(decided?.priority).toBeUndefined();
      });

      test("朝の記録が無くても、昼だけで使いすぎていれば伝えること", () => {
        const decided = decide([kcalMeal(today, "12:20", 2000)]);

        expect(decided?.priority).toEqual({
          type: "little_energy_left",
          remainingKcal: -100,
          usualDinnerKcal: 665,
        });
      });

      test("夜の記録が2日分あれば、その日ごとの合計の中央値を、ふつうの夜の1食とすること", () => {
        const decided = decide([
          kcalMeal("2026-10-13", "18:00", 600),
          kcalMeal("2026-10-13", "20:00", 200),
          kcalMeal("2026-10-15", "19:00", 1000),
          kcalMeal(today, "12:20", 1181),
        ]);

        expect(decided?.priority).toEqual({
          type: "little_energy_left",
          remainingKcal: 719,
          usualDinnerKcal: 900,
        });
      });

      test("夜の記録が1日分しか無ければ、目安の35%を、ふつうの夜の1食とすること", () => {
        const decided = decide([
          kcalMeal("2026-10-15", "19:00", 1000),
          kcalMeal(today, "12:20", 1181),
        ]);

        expect(decided?.priority).toBeUndefined();
      });

      test("朝や間食では、判断しないこと", () => {
        const decided = [
          decide([kcalMeal(today, "07:30", 1500)]),
          decide([kcalMeal(today, "15:30", 1500)]),
        ];

        expect(decided.map((request) => request?.priority)).toEqual([undefined, undefined]);
      });
    });

    describe("夜の食事で、今日の合計", () => {
      test("目安を1割より多く超えたら、超えた分を伝えること", () => {
        const decided = decide([kcalMeal(today, "12:20", 1000), kcalMeal(today, "19:30", 1091)]);

        expect(decided?.priority).toEqual({ type: "energy_over_guide", overKcal: 191 });
      });

      test("目安をちょうど1割超えただけなら、伝えないこと", () => {
        const decided = decide([kcalMeal(today, "12:20", 1000), kcalMeal(today, "19:30", 1090)]);

        expect(decided?.priority).toBeUndefined();
      });

      test("目安を超えたと同じ日にもう伝えていれば、夜の2つ目の食事では伝えないこと", () => {
        const decided = decide([kcalMeal(today, "18:30", 2200), kcalMeal(today, "20:30", 200)], {
          previousFeedbacks: saidOn(today, "energy_over_guide"),
        });

        expect(decided?.priority).toBeUndefined();
      });

      test("目安を超えたと昨日伝えていても、今日も超えたら伝えること", () => {
        const decided = decide([kcalMeal(today, "19:30", 2200)], {
          previousFeedbacks: saidOn("2026-10-15", "energy_over_guide"),
        });

        expect(decided?.priority).toEqual({ type: "energy_over_guide", overKcal: 300 });
      });
    });

    describe("昼の食事で、今日の脂質", () => {
      test("目安の8割に届いたら、伝えること", () => {
        expect(decide([fatLunch(44)])?.priority).toEqual({
          type: "fat_near_guide",
          fat: 44,
          guideFat: 55,
        });
      });

      test("目安の8割に届かなければ、伝えないこと", () => {
        expect(decide([fatLunch(43)])?.priority).toBeUndefined();
      });

      test("3日前に伝えていれば、伝えないこと", () => {
        const decided = decide([fatLunch(44)], {
          previousFeedbacks: saidOn("2026-10-13", "fat_near_guide"),
        });

        expect(decided?.priority).toBeUndefined();
      });

      test("4日前に伝えていても、また伝えること", () => {
        const decided = decide([fatLunch(44)], {
          previousFeedbacks: saidOn("2026-10-12", "fat_near_guide"),
        });

        expect(decided?.priority?.type).toBe("fat_near_guide");
      });

      test("夜に使える分も少なければ、カロリーを先に伝えること", () => {
        expect(decide([fatLunch(44, 1400)])?.priority?.type).toBe("little_energy_left");
      });

      test("夜に使える分が少ないと同じ日にもう伝えていれば、脂質を伝えること", () => {
        const decided = decide([fatLunch(44, 1400)], {
          previousFeedbacks: saidOn(today, "little_energy_left"),
        });

        expect(decided?.priority?.type).toBe("fat_near_guide");
      });
    });

    describe("朝の食事で、直近のたんぱく質", () => {
      test("朝昼夜がそろった直近3日とも目安の8割に届かなければ、伝えること", () => {
        const decided = decide([
          ...fullDay("2026-10-13", 87),
          ...fullDay("2026-10-14", 87),
          ...fullDay("2026-10-15", 87),
          breakfast(),
        ]);

        expect(decided?.priority).toEqual({ type: "protein_short_for_days", guideProtein: 110 });
      });

      test("3日のうち1日でも目安の8割に届いていれば、伝えないこと", () => {
        const decided = decide([
          ...fullDay("2026-10-13", 87),
          ...fullDay("2026-10-14", 88),
          ...fullDay("2026-10-15", 87),
          breakfast(),
        ]);

        expect(decided?.priority).toBeUndefined();
      });

      test("朝昼夜がそろわない日を飛ばし、7日前までのそろった3日で判断すること", () => {
        const decided = decide([
          ...fullDay("2026-10-09", 87),
          ...fullDay("2026-10-12", 87),
          ...fullDay("2026-10-14", 87),
          kcalMeal("2026-10-15", "12:20", 500),
          breakfast(),
        ]);

        expect(decided?.priority?.type).toBe("protein_short_for_days");
      });

      test("8日前の記録は、数えないこと", () => {
        const decided = decide([
          ...fullDay("2026-10-08", 87),
          ...fullDay("2026-10-12", 87),
          ...fullDay("2026-10-14", 87),
          breakfast(),
        ]);

        expect(decided?.priority).toBeUndefined();
      });

      test("3日前に伝えていれば、伝えないこと", () => {
        const decided = decide(
          [
            ...fullDay("2026-10-13", 87),
            ...fullDay("2026-10-14", 87),
            ...fullDay("2026-10-15", 87),
            breakfast(),
          ],
          { previousFeedbacks: saidOn("2026-10-13", "protein_short_for_days") },
        );

        expect(decided?.priority).toBeUndefined();
      });
    });

    describe("1食のたんぱく質", () => {
      test("料理を合わせて目安の35%に届いたら、約何割かを伝えること", () => {
        expect(decide([proteinSplitInto([20, 19])])?.priority).toEqual({
          type: "protein_rich_meal",
          guideTenths: 4,
        });
      });

      test("目安の35%に届かなければ、伝えないこと", () => {
        expect(decide([proteinSplitInto([20, 18])])?.priority).toBeUndefined();
      });

      test("前の食事と合わせて35%に届いただけなら、伝えないこと", () => {
        const decided = decide([proteinSplitInto([30], "12:20"), proteinSplitInto([30])]);

        expect(decided?.priority).toBeUndefined();
      });

      test("3日前に伝えていれば伝えず、4日前ならまた伝えること", () => {
        const decided = ["2026-10-13", "2026-10-12"].map((saidDay) =>
          decide([proteinSplitInto([40])], {
            previousFeedbacks: saidOn(saidDay, "protein_rich_meal"),
          }),
        );

        expect(decided.map((request) => request?.priority?.type)).toEqual([
          undefined,
          "protein_rich_meal",
        ]);
      });

      test("たんぱく質が足りない日が続いた朝でも、この1食でとれたことを伝えること", () => {
        const decided = decide([
          ...fullDay("2026-10-13", 87),
          ...fullDay("2026-10-14", 87),
          ...fullDay("2026-10-15", 87),
          proteinSplitInto([40], "07:30"),
        ]);

        expect(decided?.priority?.type).toBe("protein_rich_meal");
      });

      test("夜に使える分も少なければ、カロリーを先に伝えること", () => {
        const decided = decide([kcalMeal(today, "07:30", 1300), proteinSplitInto([40], "12:20")]);

        expect(decided?.priority?.type).toBe("little_energy_left");
      });
    });

    test("1日の目安が無ければ、何も伝えず、目安が無いと渡すこと", () => {
      expect(decide([kcalMeal(today, "12:20", 2000)], { dailyGuide: undefined })).toMatchObject({
        priority: undefined,
        guide: undefined,
        dayTotal: { energyKcal: 2000 },
      });
    });

    test("今日の食事に推定できていないものがあれば、合計を出さず、何も伝えないこと", () => {
      const decided = decide([
        build.meal(today, "07:30", undefined),
        kcalMeal(today, "12:20", 2000),
      ]);

      expect(decided).toMatchObject({
        priority: undefined,
        dayTotal: undefined,
        earlierMealsToday: [{ slot: "朝", dishes: undefined }],
      });
    });

    test("今日の料理に栄養の分からないものがあれば、合計を出さず、何も伝えないこと", () => {
      const decided = decide([
        build.meal(today, "12:20", [
          build.dish("から揚げ弁当", [2000, 30, 50, 80]),
          build.unknownDish("スープ"),
        ]),
      ]);

      expect(decided).toMatchObject({ priority: undefined, dayTotal: undefined });
    });
  });

  describe("食べてから4時間より後に記録した食事", () => {
    test("昼なら、夜に使える分を判断せず、このあとの食事を分からないとすること", () => {
      const decided = decide([
        build.meal(today, "12:20", [build.dish("から揚げ弁当", [1800, 30, 60, 80])], {
          recordedAfterMinutes: 241,
        }),
      ]);

      expect(decided).toMatchObject({
        priority: undefined,
        upcoming: undefined,
      });
    });

    test("夜なら、目安を超えたことを伝えること", () => {
      const decided = decide([
        build.meal(today, "18:20", [build.dish("から揚げ弁当", [2200, 30, 60, 80])], {
          recordedAfterMinutes: 241,
        }),
      ]);

      expect(decided?.priority?.type).toBe("energy_over_guide");
    });

    test("ちょうど4時間なら、すぐ記録した食事と同じに扱うこと", () => {
      const decided = decide([
        build.meal(today, "12:20", [build.dish("から揚げ弁当", [1800, 30, 60, 80])], {
          recordedAfterMinutes: 240,
        }),
      ]);

      expect(decided).toMatchObject({
        priority: { type: "little_energy_left" },
        upcoming: { slots: ["夜"] },
      });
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

  test("今日の食事は栄養つき、前の7日の食事は料理と主な材料だけで渡すこと", () => {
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
      pastMeals: [
        {
          daysAgo: 7,
          slot: "夜",
          dishes: [{ name: "親子丼", mainIngredients: ingredientNames.slice(0, 6) }],
        },
        { daysAgo: 1, slot: "昼", dishes: undefined },
      ],
      dayTotal: undefined,
      guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
      upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
      personalNotes: ["えびは食べられない"],
      recentBodiesNewestFirst: [],
      priority: undefined,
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
        topic: "interest",
        body: `${index + 1}つ目`,
      })),
    });

    expect(decided?.recentBodiesNewestFirst).toEqual([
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

  describe("出すかどうか", () => {
    test("100 kcal に満たない食事にも出すこと", () => {
      expect(decide([kcalMeal(today, "15:30", 8)])).toMatchObject({
        meal: { slot: "間食" },
        priority: undefined,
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
