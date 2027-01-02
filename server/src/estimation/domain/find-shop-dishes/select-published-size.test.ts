import { beforeEach, describe, expect, test } from "vitest";
import type { FoundShopItems, ShopItem } from "../search-shop-item";
import { createFoundShopItems } from "../testing/create-found-shop-items";
import { createShopItemSize } from "../testing/create-shop-item-size";
import { selectPublishedSize } from "./select-published-size";

const selectSizeOf = (
  asked: { item?: string; writtenItem?: string; size?: string; mentionsTakeout?: boolean },
  found: Partial<FoundShopItems>,
): string | undefined =>
  selectPublishedSize(
    {
      item: asked.item ?? "見本丼",
      writtenItem: asked.writtenItem ?? asked.item ?? "見本丼",
      size: asked.size,
      mentionsTakeout: asked.mentionsTakeout ?? false,
    },
    createFoundShopItems(found),
  )?.publication.size;

const createItem = (sizes: readonly string[], overrides?: Partial<ShopItem>): ShopItem => ({
  name: "見本丼",
  section: undefined,
  sizes: sizes.map((size) => createShopItemSize({ size })),
  ...overrides,
});

const selectSectionOf = (
  asked: { size?: string; mentionsTakeout?: boolean },
  found: Partial<FoundShopItems>,
): string | undefined => {
  const published = selectPublishedSize(
    {
      item: "見本丼",
      writtenItem: "見本丼",
      size: asked.size,
      mentionsTakeout: asked.mentionsTakeout ?? false,
    },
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
          { item: "見本丼", writtenItem: "見本丼", size: undefined, mentionsTakeout: false },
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

    test("一覧から選び直した品でも、使う人の言葉にその中身が無ければ使わないこと", () => {
      const name = "見本丼（お子様用）";

      expect(
        ["見本丼", "お子様用の見本丼"].map((writtenItem) =>
          selectSizeOf({ item: name, writtenItem }, { items: [createItem(["並盛"], { name })] }),
        ),
      ).toEqual([undefined, "並盛"]);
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
    test("店内の値とは限らないので使わないこと", () => {
      expect(
        selectSizeOf({}, { items: [createItem(["並盛"], { section: "持ち帰り 店内調理の丼" })] }),
      ).toBeUndefined();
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

    test("持ち帰りの言葉があれば、どちらの値も使わないこと", () => {
      expect([
        selectSectionOf({ size: "大盛", mentionsTakeout: true }, { match: "name", items }),
        selectSectionOf({ mentionsTakeout: true }, { match: "name", items: sizeless }),
      ]).toEqual([undefined, undefined]);
    });
  });

  describe("持ち帰り用の値が無いとき", () => {
    test("持ち帰りの言葉があっても、返った値を使うこと", () => {
      expect(selectSizeOf({ mentionsTakeout: true }, { items: [createItem(["並盛"])] })).toBe(
        "並盛",
      );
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

  describe("大きさの無い値と、大きさのある値が並んでいるとき", () => {
    test("大きさの無い値を、ふつうの大きさとして使わないこと", () => {
      const sizes = [undefined, "大盛"].map((size) => createShopItemSize({ size }));
      expect(
        selectSectionOf({}, { match: "name", items: [createItem([], { sizes })] }),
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
