import { beforeEach, describe, expect, test } from "vitest";
import type { Menu, MenuItem } from "../menu";
import { maximumListedSizeCount, selectMenuItems } from "./index";

describe("店の品の一覧から選ぶ", () => {
  describe("言葉を含む品と、落とした品があるとき", () => {
    let menu: Menu;
    beforeEach(() => {
      menu = {
        items: [item("見本丼", 2), item("ねぎ見本丼", 2), item("見本そば", 1)],
        rejectedSizes: [
          { name: "見本丼", size: "特盛" },
          { name: "見本うどん", size: null },
        ],
      };
    });

    test("言葉が無ければ、全部の品を表の順に返すこと", () => {
      expect(selectMenuItems(menu)).toEqual({
        result: "selected",
        items: menu.items,
        omittedItems: 0,
      });
    });

    test("かなとカナ、空白の違いをそろえて、品名に言葉を含む品だけを返すこと", () => {
      expect([select("見本丼"), select("ネギ 見本")]).toEqual([
        ["見本丼", "ねぎ見本丼"],
        ["ねぎ見本丼"],
      ]);
    });

    test("落とした品だけが言葉を含めば value_rejected、どの品も含まなければ not_on_menu にすること", () => {
      expect([select("見本うどん"), select("見本ラーメン")]).toEqual([
        "value_rejected",
        "not_on_menu",
      ]);
    });

    test("記号だけの言葉には、全部の品でなく not_on_menu を返すこと", () => {
      expect([select("・"), select("（）")]).toEqual(["not_on_menu", "not_on_menu"]);
    });

    test("空の言葉なら、言葉が無いのと同じに全部の品を返すこと", () => {
      expect(selectMenuItems(menu, "")).toEqual(selectMenuItems(menu));
    });

    const select = (words: string) => {
      const selection = selectMenuItems(menu, words);
      return selection.result === "selected"
        ? selection.items.map(({ name }) => name)
        : selection.result;
    };
  });

  describe("大きさの数が、ちょうど上限の店のとき", () => {
    let menu: Menu;
    beforeEach(() => {
      menu = {
        items: [item("見本丼", maximumListedSizeCount - 1), item("見本そば", 1)],
        rejectedSizes: [],
      };
    });

    test("1品も落とさないこと", () => {
      expect(selectMenuItems(menu)).toMatchObject({ omittedItems: 0 });
    });
  });

  describe("大きさの数が、途中の品で上限を超える店のとき", () => {
    let menu: Menu;
    beforeEach(() => {
      menu = {
        items: [
          item("見本丼", maximumListedSizeCount - 1),
          item("見本カレー", 2),
          item("見本そば", 1),
        ],
        rejectedSizes: [],
      };
    });

    test("超える品から後ろを返さず、返さなかった品の数を付けること", () => {
      expect(selectMenuItems(menu)).toEqual({
        result: "selected",
        items: menu.items.slice(0, 1),
        omittedItems: 2,
      });
    });
  });
});

const item = (name: string, sizeCount: number): MenuItem => ({
  name,
  section: null,
  sizes: Array.from({ length: sizeCount }, (_, index) => ({
    size: `大きさ${index}`,
    kcal: 700,
    protein: null,
    fat: null,
    carbohydrate: null,
    salt: null,
    others: [],
  })),
});
