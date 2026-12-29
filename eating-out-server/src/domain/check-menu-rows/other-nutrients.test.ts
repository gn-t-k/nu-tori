import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourcePage } from "../source-page";
import { createRow, lineOf, listReasons, table } from "./testing/check-table";
import { cell } from "./testing/create-sample-table";

describe("ほかの栄養の名前と単位の、照らし合わせ", () => {
  describe("2行に割れた見出し", () => {
    test("つないだ名前の栄養を受け、隣の列の値を落とすこと", () => {
      const html = table(
        ["品名", "熱量", "コレステ", "ビタミン", "ビタミン", "飽和"],
        ["", "kcal", "ロール ㎎", "Ａ μg", "Ｄ μg", "脂肪酸 g"],
        ["見本丼", "650", "41", "35", "1.2", "4.1"],
      );
      const nutrients = [
        { nutrient: "コレステロール", amount: 41, unit: "mg" },
        { nutrient: "ビタミンA", amount: 35, unit: "μg" },
        { nutrient: "ビタミンD", amount: 1.2, unit: "μg" },
        { nutrient: "飽和脂肪酸", amount: 4.1, unit: "g" },
      ] satisfies MenuRow["others"];
      expect(listReasons(html, [createRow({ kcal: 650, others: nutrients })])).toEqual([]);
      const withNeighborAmount = nutrients.map((_, index) =>
        nutrients.map((other, position) => ({
          ...other,
          amount: nutrients[(position + (position === index ? 1 : 0)) % 4]?.amount ?? 0,
        })),
      );
      expect(
        withNeighborAmount.map((others) => listReasons(html, [createRow({ kcal: 650, others })])),
      ).toEqual(withNeighborAmount.map(() => ["nutrient_not_labeled"]));
    });

    test("名前のすぐ後ろに書かれた単位と違う単位を落とすこと", () => {
      const sources = [
        table(["品名", "熱量", "ビタミン"], ["", "", "Ａ μg"], ["見本丼", "650", "35"]),
        table(["品名", "熱量", "ビタミンAμg"], ["見本丼", "650", "35"]),
        table(["品名", "熱量", "ビタミンA(μg)"], ["見本丼", "650", "35"]),
      ];
      const units = ["μg", "mg", "g"] as const;
      expect(
        sources.map((html) =>
          units.map((unit) =>
            listReasons(html, withOther({ nutrient: "ビタミンA", amount: 35, unit })),
          ),
        ),
      ).toEqual(sources.map(() => [[], ["unit_different"], ["unit_different"]]));
    });

    test("PDF で、名前と単位が別のかたまりに分かれ、数字がその片方の下にしか無くても受けること", () => {
      const ends = [200, 214, 218];
      expect(
        ends.map((x) =>
          listReasons(
            createSplitPages(x),
            withOther({ nutrient: "ビタミンA", amount: 35, unit: "μg" }),
          ),
        ),
      ).toEqual(ends.map(() => []));
      expect(
        ends.map((x) =>
          listReasons(
            createSplitPages(x),
            withOther({ nutrient: "ビタミンA", amount: 1.2, unit: "μg" }),
          ),
        ),
      ).toEqual(ends.map(() => ["nutrient_not_labeled"]));
    });

    test("数字の無い隣の列の見出しとつないで、隣の列の値を受けないこと", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "熱量"], 0),
            ...lineOf(["見本丼", "650"], 3),
            ...splitHeading(200, ["ビタミン", "Ａ"]),
            ...splitHeading(213, ["", "Ｄ"]),
            { ...cell("1.2", 0, 3), x: 213, width: 8 },
          ],
        },
      ];
      expect(
        listReasons(pages, withOther({ nutrient: "ビタミンA", amount: 1.2, unit: "μg" })),
      ).toEqual(["nutrient_not_labeled"]);
    });

    test("名前の続きが違う列の値を、短いほうの名前で受けないこと", () => {
      const html = table(
        ["品名", "熱量", "ビタミン", "ビタミン", "飽和"],
        ["", "", "B1 mg", "B12 μg", "脂肪酸 g"],
        ["見本丼", "650", "0.3", "2.4", "4.1"],
      );
      expect(
        listReasons(html, [
          createRow({ kcal: 650, others: [{ nutrient: "ビタミンB1", amount: 2.4, unit: "μg" }] }),
        ]),
      ).toEqual(["nutrient_not_labeled"]);
      expect(
        listReasons(html, [
          createRow({ kcal: 650, others: [saturatedFat, { ...saturatedFat, nutrient: "脂肪酸" }] }),
        ]),
      ).toEqual(["nutrient_not_labeled"]);
    });
  });

  describe("単位の1文字の書き方", () => {
    test("見出しと値の「㎎」「㎍」「㎉」「㌘」を、mg・μg・kcal・g と同じに読むこと", () => {
      const sources = [
        table(
          ["品名", "熱量(㎉)", "ナトリウム(㎎)", "ビタミンA(㎍)", "糖質(㌘)"],
          ["見本丼", "650", "984", "35", "80.2"],
        ),
        table(
          ["品名", "熱量", "ナトリウム", "ビタミンA", "糖質"],
          ["見本丼", "650㎉", "984㎎", "35㎍", "80.2㌘"],
        ),
        table(
          ["品名", "熱量(㌔㌍)", "ナトリウム(㍉㌘)", "ビタミンA(㎍)", "糖質(ｇ)"],
          ["見本丼", "650㌔㌍", "984㍉㌘", "35㎍", "80.2ｇ"],
        ),
      ];
      const others: MenuRow["others"] = [
        { nutrient: "ナトリウム", amount: 984, unit: "mg" },
        { nutrient: "ビタミンA", amount: 35, unit: "μg" },
        { nutrient: "糖質", amount: 80.2, unit: "g" },
      ];
      expect(sources.map((html) => listReasons(html, [createRow({ kcal: 650, others })]))).toEqual([
        [],
        [],
        [],
      ]);
      const wrongUnits = others.map(
        (other) => ({ ...other, unit: other.unit === "g" ? "mg" : "g" }) as const,
      );
      expect(
        sources.map((html) => wrongUnits.flatMap((other) => listReasons(html, withOther(other)))),
      ).toEqual(sources.map(() => wrongUnits.map(() => "unit_different")));
    });

    test("PFC の見出しと値の「㌘」を読み、隣の列の値を落とすこと", () => {
      const html = table(
        ["品名", "熱量(㎉)", "P(㌘)", "F(㌘)", "C(㌘)", "塩(㌘)"],
        ["見本丼", "650㎉", "20.1㌘", "15.2㌘", "88.3㌘", "2.5㌘"],
      );
      const row = createRow({ kcal: 650, protein: 20.1, fat: 15.2, carbohydrate: 88.3, salt: 2.5 });
      expect(listReasons(html, [row])).toEqual([]);
      expect(listReasons(html, [{ ...row, salt: null, carbohydrate: 2.5 }])).toEqual([
        "carbohydrate_not_labeled",
      ]);
    });

    test("大きさの「200㌘」を、200g と 200グラムのどちらで書き出しても受け、別の大きさは落とすこと", () => {
      const html = table(
        ["品名", "大きさ", "熱量"],
        ["見本焼き", "200㌘", "500"],
        ["見本焼き", "300㌘", "750"],
      );
      const sizes = ["200g", "200㌘", "200グラム", "300g"];
      expect(
        sizes.map((size) => listReasons(html, [createRow({ name: "見本焼き", size, kcal: 500 })])),
      ).toEqual([[], [], [], ["size_not_on_line"]]);
    });
  });
});

const withOther = (other: MenuRow["others"][number]): NonEmpty<MenuRow> => [
  createRow({ kcal: 650, others: [other] }),
];

const splitHeading = (x: number, [upper = "", ...lower]: readonly string[]) => [
  { ...cell(upper, 0, 0), x, width: 32 },
  ...lower.map((text, index) => ({ ...cell(text, 0, 1), x: x + index * 12, width: 8 })),
];

const createSplitPages = (numberX: number): SourcePage[] => [
  {
    cells: [
      ...lineOf(["品名", "熱量"], 0),
      ...lineOf(["見本丼", "650"], 3),
      ...splitHeading(200, ["ビタミン", "Ａ", "μg"]),
      ...splitHeading(240, ["ビタミン", "Ｄ", "μg"]),
      { ...cell("35", 0, 3), x: numberX, width: 8 },
      { ...cell("1.2", 0, 3), x: numberX + 40, width: 12 },
    ],
  },
];

const saturatedFat = { nutrient: "飽和脂肪酸", amount: 4.1, unit: "g" } as const;
