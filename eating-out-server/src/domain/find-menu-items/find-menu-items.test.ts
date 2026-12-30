import { beforeEach, describe, expect, test } from "vitest";
import type { Menu, MenuItem } from "../menu";
import { findMenuItems } from "./index";

describe("品を文字で当てる", () => {
  let menu: Menu;
  beforeEach(() => {
    menu = {
      items: [
        item("見本丼", ["並盛", "大盛"]),
        item("ねぎ見本丼", ["並盛", "大盛"]),
        item("ポテト®", ["S", "M", "L"]),
        item("から揚げ定食(5個)", [null]),
        item("から揚げ定食(8個)", [null]),
        item("見本そば", ["並盛"]),
        item("見本うどん", [null]),
        item("見本カレー", ["並盛", "大盛"]),
      ],
      rejectedSizes: [
        { name: "見本そば", size: "大盛" },
        { name: "見本・うどん", size: "並盛" },
        { name: "見本・カレー", size: "大盛" },
      ],
    };
  });

  test("大きさの書き方が違っても、その1件に決めること", () => {
    const words = ["見本丼 大盛", "見本丼大", "大盛り見本丼", "見本丼の大盛", "ポテト Lサイズ"];
    expect(words.map((word) => find(word))).toEqual([
      "exact 見本丼:大盛",
      "exact 見本丼:大盛",
      "exact 見本丼:大盛",
      "exact 見本丼:大盛",
      "exact ポテト®:L",
    ]);
  });

  test("かなとカナ、全角と半角の違いをそろえること", () => {
    expect(find("ネギ見本丼　並")).toBe("exact ねぎ見本丼:並盛");
  });

  describe("品名に飾りの印が付いているとき", () => {
    beforeEach(() => {
      menu = {
        items: [
          item("★塩見本丼", [null]),
          item("見本丼☆", ["並盛", "大盛"]),
          item("見本カレー★", [null]),
          item("見本カレー★★", [null]),
          item("見本そば", [null]),
          item("味噌見本丼(3枚)", [null]),
          item("★味噌見本丼(5枚)", [null]),
        ],
        rejectedSizes: [{ name: "★見本そば", size: null }],
      };
    });

    test("印を言っても言わなくても、その品に決めること", () => {
      const words = ["塩見本丼", "★塩見本丼", "見本丼 大盛", "見本丼☆大盛"];
      expect(words.map((word) => find(word))).toEqual([
        "exact ★塩見本丼:null",
        "exact ★塩見本丼:null",
        "exact 見本丼☆:大盛",
        "exact 見本丼☆:大盛",
      ]);
    });

    test("かっこの中まで言えばその品に決め、言わなければ、印の有る品も無い品も並べること", () => {
      expect(["味噌見本丼(5枚)", "味噌見本丼"].map((word) => find(word))).toEqual([
        "exact ★味噌見本丼(5枚):null",
        "name 味噌見本丼(3枚):null ★味噌見本丼(5枚):null",
      ]);
    });

    test("印だけが違う品を、同じ品と見ないこと", () => {
      expect(["見本カレー", "見本カレー★★", "★見本そば"].map((word) => find(word))).toEqual([
        "name 見本カレー★:null 見本カレー★★:null",
        "exact 見本カレー★★:null",
        "value_rejected",
      ]);
    });
  });

  test("かっこの中を言わなければ、当たる品をすべて並べること", () => {
    expect(find("から揚げ定食")).toBe("name から揚げ定食(5個):null から揚げ定食(8個):null");
  });

  test("表に無い大きさを言われたら、その品の大きさを全部並べること", () => {
    expect(find("見本丼 特大")).toBe("name 見本丼:並盛,大盛");
  });

  test("1件しか残っていなくても、落とした大きさがあれば exact にしないこと", () => {
    expect(find("見本そば")).toBe("name 見本そば:並盛");
  });

  test("落とした大きさを言われたら、残った大きさを返さないこと", () => {
    expect(find("見本そば 大盛")).toBe("value_rejected");
  });

  test("落とした品のうち、残った品と大きさでも見分けられないものを数えること", () => {
    expect(
      ["見本そば", "見本うどん", "見本カレー", "見本カレー 大盛"].map((word) => {
        const found = findMenuItems(menu, word);
        return found.result === "matched" ? found.rejectedItems : undefined;
      }),
    ).toEqual([0, 1, 1, 1]);
  });

  test("名前の一部だけが同じ品には当てないこと", () => {
    const words = ["チーズ見本丼", "見本丼弁当", "見本", ""];
    expect(words.map((word) => find(word))).toEqual(words.map(() => "not_on_menu"));
  });

  const find = (words: string): string => {
    const found = findMenuItems(menu, words);
    if (found.result !== "matched") return found.result;
    const items = found.items.map(
      ({ name, sizes }) => `${name}:${sizes.map(({ size }) => String(size)).join(",")}`,
    );
    return [found.match, ...items].join(" ");
  };
});

const item = (name: string, sizes: (string | null)[]): MenuItem => ({
  name,
  section: null,
  sizes: sizes.map((size) => ({
    size,
    kcal: 500,
    protein: null,
    fat: null,
    carbohydrate: null,
    salt: null,
    others: [],
  })),
});
