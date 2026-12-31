import { describe, expect, test } from "vitest";
import { type FoodQuery, findFoods } from "../../domain/food-composition/find-foods";
import type { SummarizedNutrientName } from "../../meal/domain/summarize-nutrients";
import { renderFoundFoods } from "./render-found-foods";

describe("成分表から探した食品の文", () => {
  test("尋ねた量を見出しにし、候補ごとにカロリーと P・F・C を書くこと", () => {
    expect(linesOf([{ words: "バナナ 生", edibleGrams: 120 }]).slice(0, 2)).toEqual([
      "「バナナ 生」の可食部 120 g あたり",
      "- バナナ 生: 112 kcal、たんぱく質 0.8 g、脂質 0.1 g、炭水化物 22.2 g",
    ]);
  });

  test("尋ねられた栄養を、単位を付けて、重ねずに足すこと", () => {
    expect(
      linesOf(
        [{ words: "バナナ 生", edibleGrams: 120 }],
        ["vitamin_c_mg", "folate_ug", "vitamin_c_mg"],
      )[1],
    ).toMatch(/、炭水化物 22\.2 g、ビタミンC 19 mg、葉酸 31 µg$/);
  });

  test("成分表に値の無い栄養は、0 でなく不明と書くこと", () => {
    expect(
      linesOf([{ words: "カットわかめ 水煮の汁", edibleGrams: 100 }], ["iodine_ug"])[1],
    ).toMatch(/^- わかめ カットわかめ 水煮の汁: .*、たんぱく質 不明、脂質 不明、/);
    expect(linesOf([{ words: "バナナ 乾", edibleGrams: 100 }], ["iodine_ug"])[1]).toMatch(
      /、ヨウ素 不明$/,
    );
  });

  test("候補が無ければ、成分表に無いと書き、ほかの食品は続けて書くこと", () => {
    const lines = linesOf([
      { words: "龘", edibleGrams: 100 },
      { words: "バナナ 生", edibleGrams: 100 },
    ]);

    expect(lines.slice(0, 3)).toEqual([
      "「龘」は成分表に無い",
      "「バナナ 生」の可食部 100 g あたり",
      "- バナナ 生: 93 kcal、たんぱく質 0.7 g、脂質 0.1 g、炭水化物 18.5 g",
    ]);
  });
});

const linesOf = (
  queries: readonly FoodQuery[],
  nutrients: readonly SummarizedNutrientName[] = [],
): string[] => renderFoundFoods(findFoods(queries), nutrients).split("\n");
