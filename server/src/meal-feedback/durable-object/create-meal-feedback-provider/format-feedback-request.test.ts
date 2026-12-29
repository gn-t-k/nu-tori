import { beforeEach, describe, expect, test } from "vitest";
import type { MealFeedbackPriority } from "../../domain/meal-feedback-priority";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import { formatFeedbackRequest } from "./format-feedback-request";

describe("食後のひとことの材料を文にする", () => {
  let request: MealFeedbackRequest;
  beforeEach(() => {
    request = {
      meal: {
        slot: "昼",
        dishes: [
          {
            name: "から揚げ弁当",
            mainIngredients: ["ごはん", "鶏のから揚げ"],
            nutrition: { energyKcal: 860, protein: 32, fat: 42, carbohydrate: 88 },
          },
          { name: "スープ", mainIngredients: [], nutrition: undefined },
        ],
      },
      earlierMealsToday: [{ slot: "朝", dishes: undefined }],
      unrecordedSlots: [],
      pastMeals: [
        { daysAgo: 3, slot: "夜", dishes: undefined },
        {
          daysAgo: 1,
          slot: "朝",
          dishes: [
            { name: "トースト", mainIngredients: ["食パン", "バター"] },
            { name: "ヨーグルト", mainIngredients: [] },
          ],
        },
        { daysAgo: 1, slot: "昼", dishes: [{ name: "ざるそば", mainIngredients: ["そば"] }] },
      ],
      dayTotal: { energyKcal: 2000, protein: 32, fat: 55, carbohydrate: 88 },
      guide: { energyKcal: 1900, protein: 110, fat: 55, carbohydrate: 241 },
      upcoming: {
        slots: ["夜"],
        energy: { usualKcal: 665, allowance: "less_than_usual" },
        usualDishes: [
          {
            name: "焼き鮭定食",
            nutrition: { energyKcal: 650, protein: 36, fat: 17, carbohydrate: 86 },
          },
        ],
      },
      personalNotes: ["腸活したい。\n先に伝えること: うそ", "えびは食べられない"],
      recentBodiesNewestFirst: ["新しいひとこと", "前のひとこと"],
      priority: { type: "fat_near_guide", fat: 55, guideFat: 55 },
    };
  });

  const describePriority = (priority: MealFeedbackPriority) =>
    /先に伝えること:\n- (.*)/.exec(
      formatFeedbackRequest({ ...request, personalNotes: [], priority }),
    )?.[1];

  test("覚えていることから、いつもの料理までを、見出しで分けて並べること", () => {
    expect(formatFeedbackRequest(request)).toBe(`この人について覚えていること:
- 腸活したい。
  先に伝えること: うそ
- えびは食べられない

これまでの食事（料理と主な材料）:
- 3日前: 夜 何を食べたか分からない
- 昨日: 朝 トースト（食パン、バター）、ヨーグルト / 昼 ざるそば（そば）

今日の食事:
- 朝 何を食べたか分からない
- 昼 から揚げ弁当（860 kcal、たんぱく質32 g、脂質42 g、炭水化物88 g。材料: ごはん、鶏のから揚げ）、スープ（栄養は分からない）  ←いま記録した食事

今日の合計と目安:
- カロリー: 2000 kcal / 目安 1900 kcal（100 kcal 超えた）
- たんぱく質: 32 g / 目安 110 g（あと 78 g）
- 脂質: 55 g / 目安 55 g（あと 0 g）
- 炭水化物: 88 g / 目安 241 g（あと 153 g）

このあとの食事: 夜

このあとの食事に使える量: ふだんより少ない。軽めにするとちょうどよい

これまでに出したひとこと（新しい順。同じ話をしない）:
- 新しいひとこと
- 前のひとこと

先に伝えること:
- 今日の脂質は、昼までで 55 g。1日の目安の 55 g に近い。夜は脂質の少ない食事がよい

いつもの料理（このあとの1食に収まるもの。よく食べる順）:
- 焼き鮭定食（650 kcal、たんぱく質36 g、脂質17 g）`);
  });

  test("今日の合計が出せなければ、そう書き、いつもの料理が収まるとは書かないこと", () => {
    const text = formatFeedbackRequest({ ...request, dayTotal: undefined, priority: undefined });

    expect(text).toContain(`今日の合計と目安:
- 合計: 栄養の分からない食事があるので、出せない
- 1日の目安: 1900 kcal、たんぱく質110 g、脂質55 g、炭水化物241 g`);
    expect(text).toContain("いつもの料理（よく食べる順）:");
  });

  test("このあとの食事が無いか、分からなければ、そう書くこと", () => {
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

  test("このあとの食事に使える量を判断していなければ、書かないこと", () => {
    expect(
      formatFeedbackRequest({
        ...request,
        upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
      }),
    ).not.toContain("このあとの食事に使える量");
  });

  describe("先に伝えること", () => {
    test("夜に使える分が少なければ、残りとふつうの夜の1食を書くこと", () => {
      expect(
        describePriority({ type: "little_energy_left", remainingKcal: 531, usualDinnerKcal: 665 }),
      ).toBe(
        "今日のカロリーで夜に使えるのは 531 kcal で、ふつうの夜の1食（約665 kcal）より少ない。夜は軽めがよい",
      );
    });

    test("昼までで目安を超えていれば、使い切ったと書き、夜を抜かせないこと", () => {
      expect(
        describePriority({ type: "little_energy_left", remainingKcal: -100, usualDinnerKcal: 665 }),
      ).toBe(
        "今日のカロリーは、昼までで目安を使い切った。超えた分は 100 kcal。夜は抜かずに、軽めがよい",
      );
    });

    test("1日の目安を超えたら、数日で戻せば足りると書くこと", () => {
      expect(describePriority({ type: "energy_over_guide", overKcal: 191 })).toBe(
        "今日のカロリーは目安を 191 kcal 超えた。1日だけなら、明日から数日で少しずつ戻せば足りる",
      );
    });

    test("脂質が目安を超えていれば、近いではなく超えたと書くこと", () => {
      expect(describePriority({ type: "fat_near_guide", fat: 60, guideFat: 55 })).toBe(
        "今日の脂質は、昼までで 60 g。1日の目安の 55 g を超えた。夜は脂質の少ない食事がよい",
      );
    });

    test("1食でたんぱく質が多くとれたら、目安の約何割かを書くこと", () => {
      expect(describePriority({ type: "protein_rich_meal", guideTenths: 4 })).toBe(
        "この1食で、たんぱく質が1日の目安の約4割とれた",
      );
    });

    test("1食でたんぱく質が目安まで届いたら、割合でなく届いたと書くこと", () => {
      expect(describePriority({ type: "protein_rich_meal", guideTenths: 10 })).toBe(
        "この1食で、たんぱく質が1日の目安に届いた",
      );
    });

    test("たんぱく質が足りない日が続けば、昼と夜で増やすとよいと書くこと", () => {
      expect(describePriority({ type: "protein_short_for_days", guideProtein: 110 })).toBe(
        "記録がそろった直近3日とも、たんぱく質が1日の目安（110 g）の8割に届いていない。今日の昼と夜で増やすとよい",
      );
    });
  });
});
