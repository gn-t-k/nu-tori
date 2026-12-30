import { describe, expect, test } from "vitest";
import type { FoundShopItems } from "./find-shop-items";
import { renderShopItems } from "./render-shop-items";

describe("店の品の文", () => {
  test("品ごとに大きさと公表値を書き、使える量を超える大きさと、省いた品の数が分かること", () => {
    expect(renderShopItems(found).split("\n")).toEqual([
      "見本屋の品（店が公表している値）。次の食事に使えるカロリーに収まる品を、残りのたんぱく質・脂質・炭水化物に合う順に並べている",
      "- 見本丼［丼もの］: 並盛 650 kcal、P 20.1 g、F 15.2 g、C 88.3 g／大盛 900 kcal、P 不明、F 不明、C 不明（次の食事に使える量を超える）",
      "ほかに 3品",
    ]);
  });

  test("軽い品があれば、足してよい相手が分かる見出しを付けて、あとに並べること", () => {
    expect(
      renderShopItems({ ...found, lightItems: found.items })
        .split("\n")
        .slice(-2),
    ).toEqual([
      "いちばん上の品に、どれか1つを足しても収まる軽い品",
      expect.stringContaining("- 見本丼［丼もの］"),
    ]);
  });

  test("古い値なら、しばらく確かめ直していないと書くこと", () => {
    expect(renderShopItems({ ...found, isStale: true })).toContain(
      "この値は、しばらく確かめ直していない",
    );
  });

  test("収まる品が無ければ、無いと書くこと", () => {
    expect(renderShopItems({ ...found, selection: "closest_because_nothing_fits" })).toContain(
      "1食になる品で、次の食事に使える量に収まるものは無い",
    );
  });

  test("店が決まらなければ、どの店かを尋ねるように、候補を書くこと", () => {
    expect(renderShopItems({ type: "choose_shop", shops: ["見本屋", "見本屋カフェ"] })).toBe(
      "どの店か決まらない。次のどれかを尋ねる: 見本屋、見本屋カフェ",
    );
  });

  test("品が無い・調べているところ・分からないを、書き分けること", () => {
    expect([
      renderShopItems({ type: "not_on_menu", shop: "見本屋" }),
      renderShopItems({ type: "pending" }),
      renderShopItems({ type: "unavailable" }),
    ]).toEqual([
      "見本屋の公表している表に、その品は無い",
      "この店の値は調べているところで、まだ分からない",
      "この店の値は分からない",
    ]);
  });
});

const found: Extract<FoundShopItems, { type: "found" }> = {
  type: "found",
  shop: "見本屋",
  isStale: false,
  selection: "fitting",
  items: [
    {
      name: "見本丼",
      section: "丼もの",
      sizes: [
        {
          size: "並盛",
          energyKcal: 650,
          proteinG: 20.1,
          fatG: 15.2,
          carbohydrateG: 88.3,
          fits: true,
        },
        {
          size: "大盛",
          energyKcal: 900,
          proteinG: undefined,
          fatG: undefined,
          carbohydrateG: undefined,
          fits: false,
        },
      ],
    },
  ],
  omittedItemCount: 3,
  lightItems: [],
};
