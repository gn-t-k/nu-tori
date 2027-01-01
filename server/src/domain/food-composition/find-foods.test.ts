import { describe, expect, test } from "vitest";
import { findFoods } from "./find-foods";

describe("食品の名前と量から、その量の栄養を探す", () => {
  test("100 g あたりの値を、尋ねた量の値にすること", () => {
    const [banana] = findFoods([{ words: "バナナ 生", edibleGrams: 200 }]);

    expect(banana).toMatchObject({ words: "バナナ 生", edibleGrams: 200 });
    expect(banana?.foods[0]).toMatchObject({
      name: "バナナ 生",
      nutrients: {
        energy_kcal: 186,
        protein_g: 1.4,
        fat_g: 0.2,
        carbohydrate_g: 37,
        vitamin_c_mg: 32,
      },
    });
  });

  test("成分表に値の無い栄養は、0 にせず項目を持たないこと", () => {
    const [driedBanana] = findFoods([{ words: "バナナ 乾", edibleGrams: 50 }]);

    expect(driedBanana?.foods[0]).toMatchObject({
      name: "バナナ 乾",
      nutrients: { energy_kcal: 157, vitamin_c_mg: 0 },
    });
    expect(driedBanana?.foods[0]?.nutrients).not.toHaveProperty("iodine_ug");
  });

  test("候補が多くても、8件までにすること", () => {
    expect(findFoods([{ words: "生", edibleGrams: 100 }])[0]?.foods).toHaveLength(8);
  });

  test("いくつか尋ねたら、尋ねた順に、それぞれの量で返すこと", () => {
    expect(
      findFoods([
        { words: "甘酢れんこん", edibleGrams: 50 },
        { words: "バナナ 生", edibleGrams: 100 },
      ]).map(({ foods }) => foods[0]),
    ).toMatchObject([
      { name: "れんこん 甘酢れんこん", nutrients: { energy_kcal: 33 } },
      { name: "バナナ 生", nutrients: { energy_kcal: 93 } },
    ]);
  });

  test("どの食品とも合わなければ、候補を空にすること", () => {
    expect(findFoods([{ words: "龘", edibleGrams: 100 }])).toEqual([
      { words: "龘", edibleGrams: 100, foods: [] },
    ]);
  });
});
