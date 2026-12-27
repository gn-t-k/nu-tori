import { beforeEach, describe, expect, test } from "vitest";
import type {
  MealFeedbackSource,
  MealFeedbackSourceMeal,
  PreviousMealFeedback,
} from "../meal-feedback-source";
import { decideMealFeedback } from "./index";
import { buildMealFeedbackSource as build } from "./testing/build-meal-feedback-source";

const dishes = {
  toast: build.dish("トースト", [230, 6, 9, 31]),
  yogurt: build.dish("ヨーグルト", [90, 5, 3, 11]),
  natto: build.dish(
    "納豆ごはん",
    [340, 12, 5, 60],
    [
      ["ごはん", 250],
      ["納豆", 90],
    ],
  ),
  sandwich: build.dish("サンドイッチ", [380, 14, 18, 40]),
  oyakodon: build.dish(
    "親子丼",
    [680, 30, 18, 94],
    [
      ["ごはん", 390],
      ["鶏もも肉", 170],
      ["卵", 95],
      ["つゆと玉ねぎ", 25],
    ],
  ),
  smallOyakodon: build.dish("親子丼", [620, 28, 17, 88]),
  karaage: build.dish("から揚げ弁当", [860, 32, 42, 88]),
  soba: build.dish(
    "ざるそば",
    [380, 16, 3, 72],
    [
      ["そば", 340],
      ["つゆ", 40],
    ],
  ),
  udon: build.dish("かけうどん", [420, 14, 4, 80]),
  curry: build.dish(
    "カレーライス",
    [790, 20, 27, 114],
    [
      ["ごはん", 390],
      ["カレールウ", 190],
      ["豚肉", 150],
      ["野菜", 60],
    ],
  ),
  salmon: build.dish(
    "焼き鮭定食",
    [650, 36, 17, 86],
    [
      ["ごはん", 330],
      ["焼き鮭", 200],
      ["味噌汁", 50],
      ["小鉢", 70],
    ],
  ),
  shogayaki: build.dish(
    "しょうが焼き定食",
    [820, 34, 32, 96],
    [
      ["ごはん", 330],
      ["豚のしょうが焼き", 400],
      ["味噌汁", 40],
      ["キャベツ", 50],
    ],
  ),
  teriyaki: build.dish("てりやきチキン", [520, 34, 28, 30]),
  coffee: build.dish("カフェラテ", [80, 4, 4, 6]),
};

const sampleMeals: readonly MealFeedbackSourceMeal[] = [
  build.meal("2026-10-12", "07:30", [dishes.toast, dishes.yogurt]),
  build.meal("2026-10-12", "12:20", [dishes.oyakodon]),
  build.meal("2026-10-12", "19:30", [dishes.curry]),
  build.meal("2026-10-13", "07:40", [dishes.natto]),
  build.meal("2026-10-13", "12:30", [dishes.karaage]),
  build.meal("2026-10-13", "19:20", [dishes.salmon]),
  build.meal("2026-10-14", "07:30", [dishes.toast, dishes.yogurt]),
  build.meal("2026-10-14", "12:15", [dishes.soba]),
  build.meal("2026-10-14", "19:40", [dishes.shogayaki]),
  build.meal("2026-10-15", "07:30", [dishes.sandwich]),
  build.meal("2026-10-15", "12:30", [dishes.udon]),
  build.meal("2026-10-15", "19:30", [dishes.teriyaki]),
  build.meal("2026-10-16", "07:40", [dishes.natto]),
  build.meal("2026-10-16", "12:20", [dishes.smallOyakodon]),
  build.meal("2026-10-16", "19:30", [dishes.udon]),
];

const recordInOrder = (
  meals: readonly MealFeedbackSourceMeal[],
  overrides: Partial<MealFeedbackSource> = {},
) => {
  const previousFeedbacks: PreviousMealFeedback[] = [];
  return meals.map((meal, index) => {
    const decided = decideMealFeedback(
      build.source(meals.slice(0, index + 1), { ...overrides, previousFeedbacks }),
    );
    if (decided === undefined) {
      return "出さない";
    }
    const { request, nutrient, suggestionReason } = decided;
    previousFeedbacks.push({
      calendarDay: meal.calendarDay,
      topic: request.topic,
      nutrient,
      suggestionReason,
      body: `${index + 1}食目のひとこと`,
    });
    return suggestionReason === undefined ? request.topic : `${request.topic}+${suggestionReason}`;
  });
};

const previous = (overrides: Partial<PreviousMealFeedback>): PreviousMealFeedback => ({
  calendarDay: "2026-10-15",
  topic: "energy_breakdown",
  nutrient: undefined,
  suggestionReason: undefined,
  body: "前のひとこと",
  ...overrides,
});

const lowFatDish = (name: string) => build.dish(name, [400, 20, 5, 60]);

const breakfast = () => build.meal("2026-10-16", "07:30", [dishes.toast, dishes.yogurt]);
const lunch = (dish: ReturnType<typeof build.dish>, recorded = { recordedAfterMinutes: 0 }) =>
  build.meal("2026-10-16", "12:30", [dish], recorded);
const dinner = (dish: ReturnType<typeof build.dish>) => build.meal("2026-10-16", "19:30", [dish]);

const withLaterMeal = (later: MealFeedbackSourceMeal) => {
  const current = breakfast();
  return build.source([current, later], { mealId: current.id });
};

const sandwichNextDay = (recorded = { recordedAfterMinutes: 0 }) =>
  build.meal("2026-10-15", "07:30", [dishes.sandwich], recorded);

const topicOf = (source: MealFeedbackSource) => decideMealFeedback(source)?.request.topic;
const factsOf = (source: MealFeedbackSource) => decideMealFeedback(source)?.request.facts;
const suggestionReasonOf = (source: MealFeedbackSource) =>
  decideMealFeedback(source)?.suggestionReason;

describe("食後のフィードバックの話題と事実", () => {
  describe("見本の5日15食を順に記録したとき", () => {
    test("目標があってもなくても、見本と同じ順の話題とすすめを選ぶこと", () => {
      expect({
        withGoal: recordInOrder(sampleMeals),
        withoutGoal: recordInOrder(sampleMeals, { dailyGuide: undefined }),
      }).toEqual({
        withGoal: [
          "remaining_energy",
          "energy_breakdown",
          "day_summary",
          "previous_meal_comparison",
          "remaining_energy+high_fat",
          "day_summary",
          "energy_breakdown",
          "previous_meal_comparison",
          "day_summary",
          "persistent_imbalance+low_protein",
          "remaining_energy",
          "day_summary",
          "energy_breakdown",
          "previous_meal_comparison",
          "day_summary",
        ],
        withoutGoal: [
          "energy_breakdown",
          "energy_breakdown",
          "出さない",
          "previous_meal_comparison",
          "previous_meal_comparison",
          "energy_breakdown",
          "energy_breakdown",
          "previous_meal_comparison",
          "energy_breakdown",
          "previous_meal_comparison",
          "previous_meal_comparison",
          "出さない",
          "energy_breakdown",
          "previous_meal_comparison",
          "出さない",
        ],
      });
    });
  });

  describe("フィードバックを出すかを決めるとき", () => {
    let source: MealFeedbackSource;

    describe("食事が 100 kcal に満たないとき", () => {
      beforeEach(() => {
        source = build.source([build.meal("2026-10-16", "15:30", [dishes.coffee])]);
      });

      test("出さないこと", () => {
        expect(decideMealFeedback(source)).toBeUndefined();
      });
    });

    describe("食事の栄養が分からないとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), build.unknownMeal("2026-10-16", "12:30")]);
      });

      test("出さないこと", () => {
        expect(decideMealFeedback(source)).toBeUndefined();
      });
    });

    describe("直近 24 時間に 9 回呼んでいるとき", () => {
      beforeEach(() => {
        source = build.source([breakfast()], { callCountInLastDay: 9 });
      });

      test("出すこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("直近 24 時間に 10 回呼んでいるとき", () => {
      beforeEach(() => {
        source = build.source([breakfast()], { callCountInLastDay: 10 });
      });

      test("出さないこと", () => {
        expect(decideMealFeedback(source)).toBeUndefined();
      });
    });

    describe("同じ日に、より後に食べた食事があるとき", () => {
      beforeEach(() => {
        source = withLaterMeal(build.unknownMeal("2026-10-16", "12:30"));
      });

      test("出さないこと", () => {
        expect(decideMealFeedback(source)).toBeUndefined();
      });
    });

    describe("より後の食事が、別の日のものだけのとき", () => {
      beforeEach(() => {
        source = withLaterMeal(build.meal("2026-10-17", "07:30", [dishes.natto]));
      });

      test("出すこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });
  });

  describe("同じ時刻に食べて一緒に送った食事が2つあるとき", () => {
    let meals: MealFeedbackSourceMeal[];
    beforeEach(() => {
      meals = [breakfast(), breakfast()];
    });

    test("片方だけに出すこと", () => {
      expect(
        meals
          .map(({ id }) => topicOf(build.source(meals, { mealId: id })))
          .filter((topic) => topic !== undefined),
      ).toEqual(["remaining_energy"]);
    });
  });

  describe("今日の食事に、値の分からないものがあるとき", () => {
    let source: MealFeedbackSource;

    describe("朝の値が分からず、夜の食事を記録したとき", () => {
      beforeEach(() => {
        source = build.source([
          build.unknownMeal("2026-10-16", "07:30"),
          lunch(dishes.oyakodon),
          dinner(dishes.shogayaki),
        ]);
      });

      test("1日のまとめでなく、その食事だけで言える話題にすること", () => {
        expect(topicOf(source)).toBe("energy_breakdown");
      });
    });

    describe("朝の値が分からず、脂質の多い昼の食事を記録したとき", () => {
      beforeEach(() => {
        source = build.source([build.unknownMeal("2026-10-16", "07:30"), lunch(dishes.karaage)]);
      });

      test("次の食事をすすめないこと", () => {
        expect(suggestionReasonOf(source)).toBe(undefined);
      });
    });
  });

  describe("過去3日とも、たんぱく質が目安を2割より多く下回ったとき", () => {
    let source: MealFeedbackSource;

    describe("朝の食事を記録したとき", () => {
      beforeEach(() => {
        source = build.source([...sampleMeals.slice(0, 9), sandwichNextDay()]);
      });

      test("続いている偏りを選び、すすめの理由と一緒に事実を渡すこと", () => {
        expect(decideMealFeedback(source)).toEqual({
          request: {
            topic: "persistent_imbalance",
            facts: [
              "記録がそろった直近3日とも、たんぱく質が1日の目安（110 g）を下回った",
              "3日前: 61 g",
              "おととい: 80 g",
              "昨日: 61 g",
              "3日とも、いちばん多くたんぱく質をとったのは 親子丼、焼き鮭定食、しょうが焼き定食",
              "例を選ぶ理由: たんぱく質が多い",
              "次の食事の例: 1つ添える",
            ],
            recentBodies: [],
            personalNotes: [],
            dishNames: ["サンドイッチ"],
          },
          nutrient: "protein",
          suggestionReason: "low_protein",
        });
      });
    });

    describe("3日のうちに、値の分からない食事があるとき", () => {
      beforeEach(() => {
        source = build.source([
          ...sampleMeals.slice(0, 9),
          build.unknownMeal("2026-10-13", "15:30"),
          sandwichNextDay(),
        ]);
      });

      test("続いている偏りを選ばないこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("3日のうちに、夜の代わりに間食だけの日があるとき", () => {
      beforeEach(() => {
        source = build.source([
          ...sampleMeals.slice(0, 8),
          build.meal("2026-10-14", "15:30", [dishes.sandwich]),
          sandwichNextDay(),
        ]);
      });

      test("続いている偏りを選ばないこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("食べてから4時間を過ぎて記録したとき", () => {
      beforeEach(() => {
        source = build.source([
          ...sampleMeals.slice(0, 9),
          sandwichNextDay({ recordedAfterMinutes: 241 }),
        ]);
      });

      test("続いている偏りを選ばないこと", () => {
        expect(topicOf(source)).toBe("previous_meal_comparison");
      });
    });

    describe("同じ栄養素の偏りを 13 日前に出したとき", () => {
      beforeEach(() => {
        source = build.source([...sampleMeals.slice(0, 9), sandwichNextDay()], {
          previousFeedbacks: [
            previous({
              calendarDay: "2026-10-02",
              topic: "persistent_imbalance",
              nutrient: "protein",
              suggestionReason: "low_protein",
            }),
          ],
        });
      });

      test("続いている偏りを選ばないこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("同じ栄養素の偏りを 14 日前に出したとき", () => {
      beforeEach(() => {
        source = build.source([...sampleMeals.slice(0, 9), sandwichNextDay()], {
          previousFeedbacks: [
            previous({
              calendarDay: "2026-10-01",
              topic: "persistent_imbalance",
              nutrient: "protein",
              suggestionReason: "low_protein",
            }),
          ],
        });
      });

      test("続いている偏りをまた選ぶこと", () => {
        expect(topicOf(source)).toBe("persistent_imbalance");
      });
    });

    describe("昨日、ほかの理由ですすめを出したとき", () => {
      beforeEach(() => {
        source = build.source([...sampleMeals.slice(0, 9), sandwichNextDay()], {
          previousFeedbacks: [
            previous({ calendarDay: "2026-10-14", suggestionReason: "high_fat" }),
          ],
        });
      });

      test("続いている偏りを選ばないこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });
  });

  describe("朝の記録がある日の、昼の食事を記録したとき", () => {
    let source: MealFeedbackSource;

    describe("夜に使える量が、いつもの夜の8割に満たないとき", () => {
      beforeEach(() => {
        source = build.source([
          build.meal("2026-10-14", "19:30", [dishes.curry]),
          build.meal("2026-10-15", "19:30", [dishes.shogayaki]),
          build.meal("2026-10-16", "07:30", [build.dish("朝の定食", [860, 60, 20, 100])]),
          lunch(dishes.udon),
        ]);
      });

      test("残りが少なめの理由ですすめること", () => {
        expect(factsOf(source)).toEqual([
          "夜に使えるのは 620 kcal。いつもの夜（約 820 kcal）より 200 kcal 少ない",
          "このあとの食事: 夜",
          "例を選ぶ理由: 軽めの量",
          "この人の記録に条件に合う料理はまだ無い",
          "次の食事の例: 1つ添える",
        ]);
      });
    });

    describe("夜の食事をいつも2回に分けて記録しているとき", () => {
      beforeEach(() => {
        source = build.source([
          ...["2026-10-14", "2026-10-15"].flatMap((day) => [
            build.meal(day, "19:00", [build.dish("焼き魚とごはん", [400, 24, 8, 52])]),
            build.meal(day, "19:30", [build.dish("唐揚げ", [420, 25, 9, 54])]),
          ]),
          build.meal("2026-10-16", "07:30", [build.dish("朝の定食", [860, 60, 20, 100])]),
          lunch(dishes.udon),
        ]);
      });

      test("いつもの夜を、夜の合計で見ること", () => {
        expect(factsOf(source)?.[0]).toBe(
          "夜に使えるのは 620 kcal。いつもの夜（約 820 kcal）より 200 kcal 少ない",
        );
      });
    });

    describe("脂質が昼までで目安の8割に届いたとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.karaage)]);
      });

      test("脂質が多めの理由ですすめること", () => {
        expect(suggestionReasonOf(source)).toBe("high_fat");
      });
    });

    describe("たんぱく質が昼までで目安の 35% に満たないとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.udon)]);
      });

      test("たんぱく質が少なめの理由ですすめること", () => {
        expect(suggestionReasonOf(source)).toBe("low_protein");
      });
    });

    describe("夜に使える量が、夜の1食の見当の 1.4 倍を超えるとき", () => {
      beforeEach(() => {
        source = build.source([
          build.meal("2026-10-16", "07:30", [build.dish("朝の定食", [320, 30, 5, 40])]),
          lunch(dishes.soba),
        ]);
      });

      test("残りが多めの理由ですすめること", () => {
        expect(suggestionReasonOf(source)).toBe("much_remaining");
      });
    });

    describe("すすめる理由が無いとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.oyakodon)]);
      });

      test("すすめずに、ほかの話題を選ぶこと", () => {
        expect([topicOf(source), suggestionReasonOf(source)]).toEqual([
          "remaining_energy",
          undefined,
        ]);
      });
    });

    describe("朝の記録が無いとき", () => {
      beforeEach(() => {
        source = build.source([lunch(dishes.karaage)]);
      });

      test("すすめず、記録した分だけの値だと渡すこと", () => {
        expect(factsOf(source)).toEqual([
          "1日の目安 1900 kcal のうち、残りは 1040 kcal",
          "このあとの食事: 夜",
          "大きさの見当: いま食べたから揚げ弁当は 860 kcal",
          "今日の朝の記録は無い。残りは記録した分だけで計算した値なので「記録した分では」と添える",
          "次の食事の例: 添えない",
        ]);
      });
    });

    describe("食べてから4時間ちょうどに記録したとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.karaage, { recordedAfterMinutes: 240 })]);
      });

      test("すすめること", () => {
        expect(suggestionReasonOf(source)).toBe("high_fat");
      });
    });

    describe("食べてから4時間を過ぎて記録したとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.soba, { recordedAfterMinutes: 241 })]);
      });

      test("すすめず、次の食事に使える量も選ばないこと", () => {
        expect(topicOf(source)).toBe("energy_breakdown");
      });
    });

    describe("昨日、ほかの理由ですすめを出したとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.karaage)], {
          previousFeedbacks: [
            previous({ calendarDay: "2026-10-15", suggestionReason: "low_protein" }),
          ],
        });
      });

      test("すすめないこと", () => {
        expect(suggestionReasonOf(source)).toBe(undefined);
      });
    });

    describe("おととい、ほかの理由ですすめを出したとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.karaage)], {
          previousFeedbacks: [
            previous({ calendarDay: "2026-10-14", suggestionReason: "low_protein" }),
          ],
        });
      });

      test("すすめること", () => {
        expect(suggestionReasonOf(source)).toBe("high_fat");
      });
    });

    describe("3日前に、同じ理由ですすめを出したとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.karaage)], {
          previousFeedbacks: [
            previous({ calendarDay: "2026-10-13", suggestionReason: "high_fat" }),
          ],
        });
      });

      test("すすめないこと", () => {
        expect(suggestionReasonOf(source)).toBe(undefined);
      });
    });

    describe("条件に合う料理が記録にいくつもあるとき", () => {
      beforeEach(() => {
        source = build.source(
          [
            build.meal("2026-10-12", "19:30", [lowFatDish("四番目")]),
            build.meal("2026-10-13", "12:30", [lowFatDish("三番目"), dishes.coffee]),
            build.meal("2026-10-13", "19:30", [lowFatDish("今朝の料理")]),
            build.meal("2026-10-14", "07:30", [lowFatDish("朝だけの料理")]),
            build.meal("2026-10-14", "12:30", [lowFatDish("a"), lowFatDish("b"), lowFatDish("c")]),
            build.meal("2026-10-14", "19:30", [lowFatDish("二番目")]),
            build.meal("2026-10-15", "12:30", [lowFatDish("すすめたばかりの料理")]),
            build.meal("2026-10-15", "19:30", [lowFatDish("一番目")]),
            build.meal("2026-10-16", "07:30", [lowFatDish("今朝の料理")]),
            lunch(build.dish("揚げ物", [600, 40, 40, 50])),
          ],
          {
            previousFeedbacks: [
              previous({
                calendarDay: "2026-10-13",
                suggestionReason: "low_protein",
                body: "夜はすすめたばかりの料理もよさそうです。",
              }),
            ],
          },
        );
      });

      test("昼と夜の2品までの食事から、近いものを3つまで渡すこと", () => {
        expect(factsOf(source)).toEqual([
          "今日の脂質は昼までで 45 g。1日の目安は 55 g",
          "夜に使えるのは 900 kcal",
          "このあとの食事: 夜",
          "例を選ぶ理由: 脂質が少ない",
          "この人がよく記録する、条件に合う料理: 一番目、二番目、三番目とカフェラテ",
          "次の食事の例: 1つ添える",
        ]);
      });
    });
  });

  describe("朝と昼の記録がある日の、夜の食事を記録したとき", () => {
    let source: MealFeedbackSource;

    describe("まだまとめを出していないとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.oyakodon), dinner(dishes.shogayaki)]);
      });

      test("合計と、目安からいちばん離れた栄養素を渡すこと", () => {
        expect(factsOf(source)).toEqual([
          "今日の記録は 3 食",
          "今日の合計は 1820 kcal。目安とほぼ同じ（目安 1900 kcal）",
          "たんぱく質は合計 75 g。目安より 35 g 少ない（目安 110 g）",
          "次の食事の例: 添えない",
        ]);
      });
    });

    describe("前のまとめでたんぱく質を取り上げたとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.oyakodon), dinner(dishes.shogayaki)], {
          previousFeedbacks: [previous({ topic: "day_summary", nutrient: "protein" })],
        });
      });

      test("ほかの栄養素を取り上げること", () => {
        expect(decideMealFeedback(source)?.nutrient).toBe("fat");
      });
    });

    describe("同じ日にまとめを出しているとき", () => {
      beforeEach(() => {
        source = build.source([breakfast(), lunch(dishes.oyakodon), dinner(dishes.shogayaki)], {
          previousFeedbacks: [
            previous({ calendarDay: "2026-10-16", topic: "day_summary", nutrient: "protein" }),
          ],
        });
      });

      test("ほかの話題にすること", () => {
        expect(topicOf(source)).toBe("energy_breakdown");
      });
    });
  });

  describe("前の食事と比べるとき", () => {
    let source: MealFeedbackSource;

    describe("料理の並びだけが違う食事が、同じ時間帯の食事より前にあるとき", () => {
      beforeEach(() => {
        source = build.source(
          [
            build.meal("2026-10-15", "12:30", [dishes.yogurt, dishes.toast]),
            build.meal("2026-10-15", "19:30", [dishes.curry]),
            build.meal("2026-10-16", "19:30", [
              build.dish("トースト", [460, 12, 18, 62]),
              dishes.yogurt,
            ]),
          ],
          { previousFeedbacks: [previous({ topic: "energy_breakdown" })] },
        );
      });

      test("同じ料理の食事と比べること", () => {
        expect(factsOf(source)).toEqual([
          "いまの食事: トーストとヨーグルト",
          "比べる食事: 昨日の昼のヨーグルトとトースト",
          "カロリー: 550 kcal と 320 kcal。いまのほうが 230 kcal 多い",
          "いちばん違うのは脂質: 21 g と 12 g。いまのほうが 9 g 多い",
          "次の食事の例: 添えない",
        ]);
      });
    });
  });

  describe("食べた時刻が時間帯の境目のとき", () => {
    let source: MealFeedbackSource;

    describe("3:59 に食べたとき", () => {
      beforeEach(() => {
        source = build.source([build.meal("2026-10-16", "03:59", [dishes.natto])]);
      });

      test("間食として話題を選ぶこと", () => {
        expect(topicOf(source)).toBe("energy_breakdown");
      });
    });

    describe("4:00 に食べたとき", () => {
      beforeEach(() => {
        source = build.source([build.meal("2026-10-16", "04:00", [dishes.natto])]);
      });

      test("朝として話題を選ぶこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("14:59 に食べたとき", () => {
      beforeEach(() => {
        source = build.source([build.meal("2026-10-16", "14:59", [dishes.natto])]);
      });

      test("昼として話題を選ぶこと", () => {
        expect(topicOf(source)).toBe("remaining_energy");
      });
    });

    describe("15:00 に食べたとき", () => {
      beforeEach(() => {
        source = build.source([build.meal("2026-10-16", "15:00", [dishes.natto])]);
      });

      test("間食として話題を選ぶこと", () => {
        expect(topicOf(source)).toBe("energy_breakdown");
      });
    });
  });

  describe("事実の書き方", () => {
    let source: MealFeedbackSource;

    describe("3品の食事を記録したとき", () => {
      beforeEach(() => {
        source = build.source([
          build.meal("2026-10-16", "19:30", [
            build.dish("小鉢", [50.4, 2, 1, 5]),
            build.dish("ごはん", [330.4, 5, 1, 73]),
            build.dish("焼き鮭", [199.8, 22, 11, 0]),
          ]),
        ]);
      });

      test("カロリーの多い2品の名前に「など」を付け、整数に丸めた値を渡すこと", () => {
        expect(factsOf(source)).toEqual([
          "いまの食事: ごはんと焼き鮭など、581 kcal",
          "ごはん: 330 kcal（この食事の約57%）",
          "焼き鮭: 200 kcal（この食事の約34%）",
          "次の食事の例: 添えない",
        ]);
      });
    });

    describe("前のひとことが4つあるとき", () => {
      beforeEach(() => {
        source = build.source([breakfast()], {
          previousFeedbacks: ["1", "2", "3", "4"].map((body) => previous({ body })),
        });
      });

      test("新しいほうの3つの本文を渡すこと", () => {
        expect(decideMealFeedback(source)?.request.recentBodies).toEqual(["2", "3", "4"]);
      });
    });
  });
});
