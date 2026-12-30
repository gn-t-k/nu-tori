import { beforeEach, describe, expect, test } from "vitest";
import type { FoundShopItems, ShopItem } from "../search-shop-item";
import { createFoundShopItems } from "../testing/create-found-shop-items";
import { createShopItemSize } from "../testing/create-shop-item-size";
import { selectPublishedSize } from "./select-published-size";

const selectSizeOf = (
  asked: { item?: string; size?: string; isTakeout?: boolean },
  found: Partial<FoundShopItems>,
): string | undefined =>
  selectPublishedSize(
    { item: asked.item ?? "見本丼", size: asked.size, isTakeout: asked.isTakeout ?? false },
    createFoundShopItems(found),
  )?.publication.size;

const createItem = (sizes: readonly string[], overrides?: Partial<ShopItem>): ShopItem => ({
  name: "見本丼",
  section: undefined,
  sizes: sizes.map((size) => createShopItemSize({ size })),
  ...overrides,
});

const selectSectionOf = (
  asked: { size?: string; isTakeout?: boolean },
  found: Partial<FoundShopItems>,
): string | undefined => {
  const published = selectPublishedSize(
    { item: "見本丼", size: asked.size, isTakeout: asked.isTakeout ?? false },
    createFoundShopItems(found),
  );
  return published && (published.publication.section ?? "店内");
};

describe("公表値を使う大きさを1つに決める", () => {
  describe("品と大きさが1つに決まって返ったとき", () => {
    test("ふつうの大きさでなくても、それを使うこと", () => {
      expect(selectSizeOf({ size: "大盛" }, { items: [createItem(["大盛"])] })).toBe("大盛");
    });

    test("大きさの区別が無い品なら、大きさを持たずに使うこと", () => {
      expect(
        selectPublishedSize(
          { item: "見本丼", size: undefined, isTakeout: false },
          createFoundShopItems({
            items: [createItem([], { sizes: [createShopItemSize({ size: undefined })] })],
          }),
        )?.publication,
      ).toMatchObject({ item: "見本丼", size: undefined });
    });

    test("P・F・C のどれかを公表していなければ使わないこと", () => {
      expect(
        selectSizeOf(
          {},
          {
            items: [
              createItem([], { sizes: [createShopItemSize({ nutrients: { energy_kcal: 650 } })] }),
            ],
          },
        ),
      ).toBeUndefined();
    });
  });

  describe("返った品名に、かっこで添えた言葉があるとき", () => {
    test("聞いた言葉にその中身が無ければ使わないこと", () => {
      expect(
        ["見本丼（お子様用）", "見本丼【お子様用】", "見本丼[お子様用]"].map((name) =>
          selectSizeOf({ size: "並盛" }, { items: [createItem(["並盛"], { name })] }),
        ),
      ).toEqual([undefined, undefined, undefined]);
    });

    test("大きさが書かれず、ふつうの大きさがあっても使わないこと", () => {
      expect(
        selectSizeOf(
          {},
          { match: "name", items: [createItem(["並盛", "大盛"], { name: "見本丼（お子様用）" })] },
        ),
      ).toBeUndefined();
    });

    test("聞いた品か大きさの言葉にその中身があれば使うこと", () => {
      expect([
        selectSizeOf(
          { item: "見本丼 おこさま用" },
          { items: [createItem(["並盛"], { name: "見本丼（オコサマ用）" })] },
        ),
        selectSizeOf(
          { size: "並盛" },
          { items: [createItem(["並盛"], { name: "見本丼（並盛）" })] },
        ),
      ]).toEqual(["並盛", "並盛"]);
    });
  });

  describe("持ち帰り用の値だけが返ったとき", () => {
    let items: ShopItem[];
    beforeEach(() => {
      items = [createItem(["並盛"], { section: "持ち帰り 店内調理の丼" })];
    });

    test("持ち帰りと書かれたときだけ使うこと", () => {
      expect([selectSizeOf({}, { items }), selectSizeOf({ isTakeout: true }, { items })]).toEqual([
        undefined,
        "並盛",
      ]);
    });
  });

  describe("店内用と持ち帰り用の値が、両方返ったとき", () => {
    let items: ShopItem[];
    let sizeless: ShopItem[];
    beforeEach(() => {
      const sections = [undefined, "持ち帰り"];
      items = sections.map((section) => createItem(["並盛", "大盛"], { section }));
      sizeless = sections.map((section) =>
        createItem([], { section, sizes: [createShopItemSize({ size: undefined })] }),
      );
    });

    test("持ち帰りと書かれていなければ、店内の値を使うこと", () => {
      expect([
        selectSectionOf({}, { match: "name", items }),
        selectSectionOf({ size: "大" }, { match: "name", items }),
        selectSectionOf({}, { match: "name", items: sizeless }),
      ]).toEqual(["店内", "店内", "店内"]);
    });

    test("持ち帰りと書かれていれば、持ち帰りの値を使うこと", () => {
      expect([
        selectSectionOf({ size: "大盛", isTakeout: true }, { match: "name", items }),
        selectSectionOf({ isTakeout: true }, { match: "name", items: sizeless }),
      ]).toEqual(["持ち帰り", "持ち帰り"]);
    });
  });

  describe("持ち帰り用の値が無いとき", () => {
    test("持ち帰りと書かれていても、返った値を使うこと", () => {
      expect(selectSizeOf({ isTakeout: true }, { items: [createItem(["並盛"])] })).toBe("並盛");
    });
  });

  describe("大きさが書かれず、品だけが決まって返ったとき", () => {
    test("ふつうの大きさがちょうど1つなら、それを使うこと", () => {
      expect(
        selectSizeOf({}, { match: "name", items: [createItem(["小盛", "並盛", "大盛"])] }),
      ).toBe("並盛");
    });

    test("全角の「Ｍサイズ」も、ふつうの大きさとして使うこと", () => {
      expect(
        selectSizeOf({}, { match: "name", items: [createItem(["Ｓサイズ", "Ｍサイズ", "ＬＬ"])] }),
      ).toBe("Ｍサイズ");
    });

    test("ふつうの大きさが無ければ使わないこと", () => {
      expect(
        selectSizeOf({}, { match: "name", items: [createItem(["小", "大"])] }),
      ).toBeUndefined();
    });

    test("ふつうの大きさが2つあれば使わないこと", () => {
      expect(
        selectSizeOf({}, { match: "name", items: [createItem(["並盛", "普通"])] }),
      ).toBeUndefined();
    });

    test("同じ名前の品が2つの欄にあれば使わないこと", () => {
      expect(
        selectSizeOf(
          {},
          {
            match: "name",
            items: [
              createItem(["並盛"], { section: "ランチ" }),
              createItem(["並盛"], { section: "ディナー" }),
            ],
          },
        ),
      ).toBeUndefined();
    });

    test("品の言葉に、表に無い大きさが混じっていれば使わないこと", () => {
      expect(
        selectSizeOf(
          { item: "見本丼特大" },
          { match: "name", items: [createItem(["並盛", "大盛"])] },
        ),
      ).toBeUndefined();
    });
  });

  describe("書かれた大きさが表に無いとき", () => {
    test("ふつうの大きさがあっても使わないこと", () => {
      expect(
        selectSizeOf({ size: "特大" }, { match: "name", items: [createItem(["並盛", "大盛"])] }),
      ).toBeUndefined();
    });
  });

  describe("似た名前の品だけが返ったとき", () => {
    test("使わないこと", () => {
      expect(selectSizeOf({}, { match: "similar" })).toBeUndefined();
    });
  });
});
