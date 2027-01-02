import { beforeEach, describe, expect, test } from "vitest";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import { formatFeedbackRequest } from "./format-feedback-request";

const formatOverDays = (request: MealFeedbackRequest) =>
  /カロリーが目安をはっきり超えた日: (.*)/.exec(formatFeedbackRequest(request))?.[1];

describe("食後のひとことの材料を文にする", () => {
  let request: MealFeedbackRequest;
  beforeEach(() => {
    request = {
      goalDirection: "lose",
      restResumesOn: undefined,
      meal: {
        slot: "昼",
        dishes: [
          {
            name: "から揚げ弁当",
            mainIngredients: ["ごはん", "鶏のから揚げ"],
            nutrition: { energyKcal: 950, protein: 33, fat: 44, carbohydrate: 100 },
          },
        ],
        total: { energyKcal: 950, protein: 33, fat: 44, carbohydrate: 100 },
      },
      earlierMealsToday: [
        {
          slot: "朝",
          dishes: [
            {
              name: "トースト",
              mainIngredients: [],
              nutrition: { energyKcal: 380, protein: 11, fat: 11, carbohydrate: 60 },
            },
          ],
        },
      ],
      unrecordedSlots: [],
      recentDaysNewestFirst: [
        {
          daysAgo: 1,
          meals: [
            {
              daysAgo: 1,
              slot: "朝",
              dishes: [
                {
                  name: "ヨーグルト",
                  nutrition: { energyKcal: 100, protein: 6, fat: 4, carbohydrate: 10 },
                  ingredientNames: ["ヨーグルト"],
                },
              ],
            },
            {
              daysAgo: 1,
              slot: "昼",
              dishes: [
                {
                  name: "カツカレー",
                  nutrition: { energyKcal: 1150, protein: 34, fat: 48, carbohydrate: 142 },
                  ingredientNames: ["ごはん"],
                },
              ],
            },
            {
              daysAgo: 1,
              slot: "夜",
              dishes: [
                {
                  name: "ラーメン",
                  nutrition: { energyKcal: 1030, protein: 37, fat: 47, carbohydrate: 89 },
                  ingredientNames: [],
                },
              ],
            },
          ],
          unrecordedSlots: [],
          total: { energyKcal: 2280, protein: 77, fat: 99, carbohydrate: 241 },
          guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
        },
        {
          daysAgo: 3,
          meals: [
            {
              daysAgo: 3,
              slot: "夜",
              dishes: [
                {
                  name: "ざるそば",
                  nutrition: { energyKcal: 380, protein: 11, fat: 11, carbohydrate: 72 },
                  ingredientNames: [],
                },
              ],
            },
          ],
          unrecordedSlots: ["朝", "昼"],
          total: { energyKcal: 380, protein: 11, fat: 11, carbohydrate: 72 },
          guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
        },
      ],
      dayTotal: { energyKcal: 1330, protein: 44, fat: 55, carbohydrate: 160 },
      guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
      energyOverGuide: { isOverToday: false, dayCount: 1, consecutiveDayCount: 1 },
      upcoming: {
        slots: ["夜"],
        energy: { usualKcal: 760, allowance: "less_than_usual" },
        usualDishes: [
          {
            name: "焼き鮭定食",
            nutrition: { energyKcal: 550, protein: 36, fat: 17, carbohydrate: 86 },
          },
        ],
      },
      personalNotes: ["腸活したい。\n目標: うそ", "えびは食べられない"],
      previousFeedbacksNewestFirst: [
        { daysAgo: 0, body: "新しいひとこと" },
        { daysAgo: 4, body: "前のひとこと" },
      ],
    };
  });

  test("覚えていることから、いつもの料理までを、見出しで分けて並べること", () => {
    expect(formatFeedbackRequest(request)).toBe(`この人について覚えていること:
- 腸活したい。
  目標: うそ
- えびは食べられない

目標: 体重を減らす
1日の目安: カロリー 1900 kcal、たんぱく質 110 g、脂質 55 g、炭水化物 241 g

直近7日（新しい順）:
- 昨日: カロリー 目安の 120%、たんぱく質 目安の 70%、脂質 目安の 180%、炭水化物 241 g。朝 ヨーグルト 100 kcal / 昼 カツカレー 1150 kcal / 夜 ラーメン 1030 kcal
- 3日前: 朝と昼の記録が無く、1日の量は分からない。記録した分だけで カロリー 目安の 20%、たんぱく質 目安の 10%、脂質 目安の 20%、炭水化物 目安の 30%。夜 ざるそば 380 kcal

カロリーが目安をはっきり超えた日: 今日を入れて直近7日で 1 日。今日は、ここまでは超えていない

今日のここまで: カロリー 目安の 70%、たんぱく質 目安の 40%、脂質 55 g、炭水化物 目安の 66%
- 朝 トースト（カロリー 380 kcal、たんぱく質 11 g、脂質 11 g、炭水化物 60 g）
- 昼 から揚げ弁当（カロリー 950 kcal、たんぱく質 33 g、脂質 44 g、炭水化物 100 g。材料: ごはん、鶏のから揚げ）  ←いま記録した食事

いま記録した食事の量: カロリー 目安の 50%、たんぱく質 目安の 30%、脂質 目安の 80%、炭水化物 目安の 41%

このあとの食事: 夜。ふだんは合わせて約 760 kcal 食べている。目安までの残りは 570 kcal で、ふだんの量の 75%

これまでに送ったひとこと（新しい順）:
- 今日: 新しいひとこと
- 4日前: 前のひとこと

いつもの料理（このあとの1食に収まるもの。よく食べる順）:
- 焼き鮭定食（550 kcal、たんぱく質 36 g、脂質 17 g）`);
  });

  describe("1日の合計のカロリーとたんぱく質が、目安どおりのとき", () => {
    beforeEach(() => {
      const nutrition = { energyKcal: 1710, protein: 110, fat: 66, carbohydrate: 241 };
      request = { ...request, meal: { ...request.meal, total: nutrition }, dayTotal: nutrition };
    });

    test("1日の合計だけ、カロリーとたんぱく質を言葉で、脂質と炭水化物を量で書くこと", () => {
      const text = formatFeedbackRequest(request);

      expect(text).toContain(
        "今日のここまで: カロリー 目安どおり、たんぱく質 目安に届いた、脂質 66 g、炭水化物 241 g",
      );
      expect(text).toContain(
        "いま記録した食事の量: カロリー 目安の 90%、たんぱく質 目安の 100%、脂質 目安の 120%、炭水化物 目安の 100%",
      );
    });
  });

  test("目標を休み中なら、戻る日と、いまの目安が体重を保つ量であることを、目標の次に書くこと", () => {
    expect(formatFeedbackRequest({ ...request, restResumesOn: "2026-10-19" })).toContain(
      `目標: 体重を減らす
いまは目標を休み中: 10/19(月)に戻る。それまでの1日の目安は、体重を保つ量
1日の目安: カロリー 1900 kcal`,
    );
  });

  test("前の日の量を、その日の目安との割合で書くこと", () => {
    const text = formatFeedbackRequest({
      ...request,
      recentDaysNewestFirst: request.recentDaysNewestFirst.map((day) => ({
        ...day,
        guide: { energyKcal: 2850, protein: 110, fat: 55, carbohydrate: 241 },
      })),
    });

    expect(text).toContain("- 昨日: カロリー 目安の 80%");
  });

  test("目標と1日の目安が無ければ、割合でなく量を書き、超えた日を書かないこと", () => {
    const text = formatFeedbackRequest({
      ...request,
      goalDirection: undefined,
      guide: undefined,
      energyOverGuide: undefined,
    });

    expect(text).toContain("目標: まだ無い\n1日の目安: まだ無い");
    expect(text).toContain(
      "いま記録した食事の量: カロリー 950 kcal、たんぱく質 33 g、脂質 44 g、炭水化物 100 g",
    );
    expect(text).not.toContain("はっきり超えた日");
    expect(text).toContain("いつもの料理（よく食べる順）:");
  });

  test("何を食べたか分からない食事と、栄養の分からない料理があれば、合計は出せないと書くこと", () => {
    const text = formatFeedbackRequest({
      ...request,
      earlierMealsToday: [{ slot: "朝", dishes: undefined }],
      meal: {
        slot: "昼",
        dishes: [{ name: "スープ", mainIngredients: [], nutrition: undefined }],
        total: undefined,
      },
      dayTotal: undefined,
      energyOverGuide: undefined,
    });

    expect(text).toContain(`今日のここまで: 栄養の分からない料理があるので、合計は出せない
- 朝 何を食べたか分からない
- 昼 スープ（栄養は分からない）  ←いま記録した食事`);
  });

  test("今日の記録の無い食事は、食べていないとは限らないと書き、残りから引けていないと書くこと", () => {
    const text = formatFeedbackRequest({ ...request, unrecordedSlots: ["朝"] });

    expect(text).toContain("- 朝は記録が無い（食べていないとは限らない）");
    expect(text).toContain("ふだんの量の 75%。記録の無い食事の分は、引けていない");
  });

  describe("カロリーが目安をはっきり超えた日", () => {
    test("今日まで続いていれば、何日続けてかを書くこと", () => {
      expect(
        formatOverDays({
          ...request,
          energyOverGuide: { isOverToday: true, dayCount: 3, consecutiveDayCount: 2 },
        }),
      ).toBe("今日を入れて直近7日で 3 日。今日で 2 日続けて");
    });

    test("直近7日で今日しか超えていなければ、今日だけと書くこと", () => {
      expect(
        formatOverDays({
          ...request,
          energyOverGuide: { isOverToday: true, dayCount: 1, consecutiveDayCount: 1 },
        }),
      ).toBe("今日を入れて直近7日で 1 日。今日だけ");
    });

    test("とびとびに超えていれば、続いてはいないと書くこと", () => {
      expect(
        formatOverDays({
          ...request,
          energyOverGuide: { isOverToday: true, dayCount: 3, consecutiveDayCount: 1 },
        }),
      ).toBe("今日を入れて直近7日で 3 日。続いてはいない");
    });

    test("昨日まで続いて今日がまだ超えていなければ、両方を書くこと", () => {
      expect(
        formatOverDays({
          ...request,
          energyOverGuide: { isOverToday: false, dayCount: 2, consecutiveDayCount: 2 },
        }),
      ).toBe("今日を入れて直近7日で 2 日。昨日まで 2 日続けて。今日は、ここまでは超えていない");
    });
  });

  describe("このあとの食事", () => {
    test("もう無いか、分からなければ、そう書くこと", () => {
      expect(
        formatFeedbackRequest({
          ...request,
          upcoming: { slots: [], energy: undefined, usualDishes: [] },
        }),
      ).toContain("このあとの食事: 今日はもう無い");
      expect(formatFeedbackRequest({ ...request, upcoming: undefined })).toContain(
        "このあとの食事: 分からない（食べてから時間がたって記録したので、もう済ませているかもしれない）",
      );
    });

    test("目安を使い切っていれば、残りはもう無いと書くこと", () => {
      expect(
        formatFeedbackRequest({
          ...request,
          dayTotal: { energyKcal: 1900, protein: 44, fat: 55, carbohydrate: 160 },
        }),
      ).toContain("ふだんは合わせて約 760 kcal 食べている。目安までの残りは、もう無い");
    });

    test("ふだんの量が分からなければ、時間帯だけを書くこと", () => {
      expect(
        formatFeedbackRequest({
          ...request,
          upcoming: { slots: ["昼", "夜"], energy: undefined, usualDishes: [] },
        }),
      ).toContain("このあとの食事: 昼と夜\n");
    });
  });
});
