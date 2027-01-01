import { describe, expect, test } from "vitest";
import type { FoundShopItems } from "./find-shop-items";
import { renderShopItems } from "./render-shop-items";

describe("店の品の文", () => {
  test("品ごとに大きさと公表値を書き、使える量を超える大きさと、省いた品の数が分かること", () => {
    expect(renderShopItems(found).split("\n")).toEqual([
      "見本屋の品（店が公表している値）。次の食事に使えるカロリーに収まる品を、残りのたんぱく質・脂質・炭水化物に合う順に並べている",
      "- 見本丼［丼もの］: 並盛 650 kcal、P 20.1 g、F 15.2 g、C 88.3 g／大盛 900 kcal、P 不明、F 不明、C 不明（カロリーと脂質が次の食事に使える量を超える）",
      "ほかに 3品",
    ]);
  });

  test("軽い品があれば、足す相手と、足した合計を書いて、あとに並べること", () => {
    expect(
      renderShopItems({
        ...found,
        lightItems: [chickenAddedToSmallBowl],
        lightItemsAddTo: smallBowl,
      })
        .split("\n")
        .slice(-2),
    ).toEqual([
      "見本丼 小盛に、どれか1つを足してもカロリーが収まる軽い品",
      "- 見本チキン: 195 kcal、P 14.8 g、F 11.4 g、C 不明。足した合計 675 kcal、P 29.8 g、F 26.4 g、C 不明（脂質が次の食事に使える量を超える）",
    ]);
  });

  test("足す相手の無い軽い品は、それだけで済ませるときの品として並べること", () => {
    expect(
      renderShopItems({ ...found, lightItems: [chicken] })
        .split("\n")
        .slice(-2),
    ).toEqual([
      "どれか1つだけで軽く済ませるときの品",
      "- 見本チキン: 195 kcal、P 14.8 g、F 11.4 g、C 不明",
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
      "この店の値は調べているところで、まだ分からない。メニューの写真があるなら、店の値が分からないことには触れず、写真の品で答える",
      "この店の値は分からない。メニューの写真があるなら、店の値が分からないことには触れず、写真の品で答える",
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
          exceeding: [],
        },
        {
          size: "大盛",
          energyKcal: 900,
          proteinG: undefined,
          fatG: undefined,
          carbohydrateG: undefined,
          fits: false,
          exceeding: ["fat"],
        },
      ],
    },
  ],
  omittedItemCount: 3,
  lightItems: [],
  lightItemsAddTo: undefined,
};

const chickenSize = {
  size: undefined,
  energyKcal: 195,
  proteinG: 14.8,
  fatG: 11.4,
  carbohydrateG: undefined,
  fits: true,
  exceeding: [],
};

const chicken = {
  name: "見本チキン",
  section: undefined,
  sizes: [{ ...chickenSize, total: undefined }],
};

const chickenAddedToSmallBowl = {
  ...chicken,
  sizes: [
    {
      ...chickenSize,
      total: {
        size: undefined,
        energyKcal: 675,
        proteinG: 29.8,
        fatG: 26.4,
        carbohydrateG: undefined,
        fits: true,
        exceeding: ["fat" as const],
      },
    },
  ],
};

const smallBowl = {
  name: "見本丼",
  size: { size: "小盛", energyKcal: 480, proteinG: 15, fatG: 15, carbohydrateG: 70 },
};
