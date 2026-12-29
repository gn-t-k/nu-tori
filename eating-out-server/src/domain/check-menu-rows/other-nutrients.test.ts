import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourceCell, SourcePage } from "../source-page";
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

  describe("PDF で、「ビタミン」の下の行に「Ａ」「Ｂ」「１」「Ｃ」と書かれた見出し", () => {
    test("つないだ名前の栄養の行を、「ビタミン」の置き方によらず受けること", () => {
      expect(vitaminTables.map((pages) => listReasons(pages, [vitaminRow]))).toEqual(
        vitaminTables.map(() => []),
      );
    });

    test("2つの栄養の値を入れ替えた行を、ビタミン同士でも、隣の炭水化物とでも落とすこと", () => {
      expect(
        vitaminTables.flatMap((pages) =>
          listSwaps(vitaminRow).flatMap((row) => listReasons(pages, [row])),
        ),
      ).toEqual(
        vitaminTables.flatMap(() => listSwaps(vitaminRow).map(() => "nutrient_not_labeled")),
      );
    });

    test("ビタミンＣの列の値を炭水化物に書いた行を落とすこと", () => {
      expect(
        vitaminTables.map((pages) => listReasons(pages, [{ ...vitaminRow, carbohydrate: 23 }])),
      ).toEqual(vitaminTables.map(() => ["carbohydrate_not_labeled"]));
    });

    test("炭水化物の見出しが「Ｃ」でも、ビタミンＣと取り違えないこと", () => {
      expect(shortHeadingTables.map((pages) => listReasons(pages, [vitaminRow]))).toEqual(
        shortHeadingTables.map(() => []),
      );
      expect(
        shortHeadingTables.flatMap((pages) => [
          ...listReasons(pages, [{ ...vitaminRow, carbohydrate: 23 }]),
          ...listReasons(pages, [withVitaminC(88.3)]),
        ]),
      ).toEqual(
        shortHeadingTables.flatMap(() => ["carbohydrate_not_labeled", "nutrient_not_labeled"]),
      );
    });

    test("ビタミンＣの列を、炭水化物の列と数えないこと", () => {
      expect(sugarVitaminTables.map((pages) => listReasons(pages, [sugarVitaminRow]))).toEqual(
        sugarVitaminTables.map(() => []),
      );
    });

    test("見出しに「１」があっても、炭水化物の列があるのに書き漏らした行を落とすこと", () => {
      expect(
        vitaminTables.map((pages) =>
          listReasons(pages, [
            {
              ...vitaminRow,
              carbohydrate: null,
              others: [...vitaminRow.others, { nutrient: "糖質", amount: 88.3, unit: "g" }],
            },
          ]),
        ),
      ).toEqual(vitaminTables.map(() => ["macronutrients_partly_omitted"]));
    });

    test("離れた数字、「100g」「1食」の数字、値の行の数字を、名前の続きと読まないこと", () => {
      expect(
        ["1", "100", "100g", "1食"].map((text) =>
          listReasons(createLoneVitaminPages(text, text === "1" ? 40 : 11), [loneVitaminRow]),
        ),
      ).toEqual(Array.from({ length: 4 }, () => ["nutrient_not_labeled"]));
      expect(listReasons(createLoneVitaminPages("1", 11), [loneVitaminRow])).toEqual([]);
      expect(listReasons(valueBesideLetterPages, valueBesideLetterRows)).toEqual([]);
    });

    test("1行に書かれた「ビタミンＢ」「１」を、つないで読むこと", () => {
      expect(listReasons(wholeNamePages, [loneVitaminRow])).toEqual([]);
      expect(listReasons(wholeNamePages, withOther({ ...vitaminB1, amount: 0.42 }))).toEqual([
        "nutrient_not_labeled",
      ]);
    });

    test("上か下にある別の表の「ビタミン」と、炭水化物の「Ｃ」をつながないこと", () => {
      expect(
        [
          [0, 4],
          [3, 0],
        ].map(([vitaminLine = 0, shortLine = 0]) =>
          listReasons(createStackedPages(vitaminLine, shortLine), stackedRows),
        ),
      ).toEqual([[], []]);
    });

    test("「ビタミン」がどの列までか分からない「Ｃ」の値を、炭水化物として受けないこと", () => {
      expect(listReasons(unclearGroupPages, [unclearGroupRow])).toEqual([
        "carbohydrate_not_labeled",
      ]);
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

const placed = (text: string, x: number, line: number, width = text.length * 8): SourceCell => ({
  ...cell(text, 0, line),
  x,
  width,
});

const vitaminColumns = [
  { nutrient: "ビタミンA", amount: 35, unit: "μg" },
  { nutrient: "ビタミンB1", amount: 0.31, unit: "mg" },
  { nutrient: "ビタミンB2", amount: 0.42, unit: "mg" },
  { nutrient: "ビタミンC", amount: 23, unit: "mg" },
] satisfies MenuRow["others"];
const vitaminRow = createRow({
  kcal: 650,
  protein: 20.1,
  fat: 15.2,
  carbohydrate: 88.3,
  salt: 2.5,
  others: vitaminColumns,
});
const withVitaminC = (amount: number): MenuRow => ({
  ...vitaminRow,
  others: vitaminColumns.map((other) =>
    other.nutrient === "ビタミンC" ? { ...other, amount } : other,
  ),
});

const listSwaps = (row: MenuRow): MenuRow[] => {
  const swapped = row.others.flatMap((left, index) =>
    row.others.slice(index + 1).map((right) => ({
      ...row,
      others: row.others.map((other) => {
        if (other === left) return { ...other, amount: right.amount };
        return other === right ? { ...other, amount: left.amount } : other;
      }),
    })),
  );
  return [...swapped, withVitaminC(2.5)];
};

type VitaminTable = {
  digitGap: number;
  headings: readonly string[];
  values: readonly number[];
  headingLine: number;
  above: readonly SourceCell[];
};

const columnPitch = 60;
const vitaminHeadings = ["Ａ", "Ｂ", "Ｂ", "Ｃ"];

const createVitaminPages = ({
  digitGap,
  headings,
  values,
  headingLine,
  above,
}: VitaminTable): SourcePage[] => {
  const vitaminStart = 100 + headings.length * columnPitch;
  return [
    {
      cells: [
        placed("品名", 0, headingLine),
        ...headings.map((text, index) => placed(text, 100 + index * columnPitch, headingLine)),
        ...above.map((written) => ({ ...written, x: written.x + vitaminStart })),
        ...vitaminHeadings.map((text, index) =>
          placed(text, vitaminStart + index * columnPitch, 1),
        ),
        ...["１", "２"].map((text, index) =>
          placed(text, vitaminStart + (index + 1) * columnPitch + 8 + digitGap, 1),
        ),
        ...["μg", "㎎", "㎎", "㎎"].map((unit, index) =>
          placed(unit, vitaminStart + index * columnPitch, 2, 12),
        ),
        placed("見本丼", 0, 3),
        ...[...values, ...vitaminColumns.map(({ amount }) => amount)].map((value, index) =>
          placed(String(value), 100 + index * columnPitch, 3, 16),
        ),
      ],
    },
  ];
};

const vitaminAbove = {
  overEachColumn: [0, 1, 2, 3].map((index) => placed("ビタミン", index * columnPitch - 6, 0, 28)),
  overAllColumns: [placed("ビタミン", 0, 0, 3 * columnPitch + 16)],
  centered: [placed("ビタミン", 78, 0, 32)],
};
const createEachVitaminPages = (
  headings: readonly string[],
  values: readonly number[],
): SourcePage[][] =>
  Object.values(vitaminAbove).flatMap((above) =>
    [0, 3].flatMap((digitGap) =>
      [0, 1].map((headingLine) =>
        createVitaminPages({ above, digitGap, headingLine, headings, values }),
      ),
    ),
  );

const vitaminTables = createEachVitaminPages(
  ["熱量", "たんぱく質", "脂質", "食塩", "炭水化物"],
  [650, 20.1, 15.2, 2.5, 88.3],
);
const shortHeadingTables = createEachVitaminPages(
  ["熱量", "塩", "P", "F", "C"],
  [650, 2.5, 20.1, 15.2, 88.3],
);
const sugarVitaminTables = createEachVitaminPages(
  ["熱量", "たんぱく質", "脂質", "食塩", "糖質"],
  [650, 20.1, 15.2, 2.5, 80.2],
);
const sugarVitaminRow = {
  ...vitaminRow,
  carbohydrate: null,
  others: [...vitaminColumns, { nutrient: "糖質", amount: 80.2, unit: "g" }],
} satisfies MenuRow;

const createLoneVitaminPages = (text: string, distance: number): SourcePage[] => [
  {
    cells: [
      placed("品名", 0, 1),
      placed("熱量", 100, 1),
      placed("ビタミン", 200, 0),
      placed("Ｂ", 200, 1),
      placed(text, 200 + distance, 1),
      placed("見本丼", 0, 3),
      placed("650", 100, 3),
      placed("0.31", 200, 3, 8),
    ],
  },
];

const valueBesideLetterPages = [
  {
    cells: [
      placed("品名", 0, 0, 10),
      placed("熱量", 11, 0),
      placed("食塩", 100, 0),
      placed("ビタミン", 0, 1, 10),
      placed("Ａ", 0, 2),
      placed("7", 11, 2),
      placed("0.2", 100, 2),
      placed("Ｂ", 0, 3),
      placed("5", 11, 3),
      placed("0.1", 100, 3),
    ],
  },
];
const valueBesideLetterRows: NonEmpty<MenuRow> = [
  createRow({ name: "A", kcal: 7, salt: 0.2 }),
  createRow({ name: "B", kcal: 5, salt: 0.1 }),
];

const vitaminB1 = { nutrient: "ビタミンB1", amount: 0.31, unit: "mg" } as const;
const loneVitaminRow = createRow({ kcal: 650, others: [vitaminB1] });
const wholeNamePages = [
  {
    cells: [
      placed("品名", 0, 0),
      placed("熱量", 100, 0),
      placed("ビタミンＢ", 200, 0),
      placed("１", 243, 0),
      placed("ビタミンＢ", 300, 0),
      placed("２", 343, 0),
      ...lineOf(["見本丼", "650", "0.31", "0.42"], 1),
    ],
  },
];

const createStackedPages = (vitaminLine: number, shortLine: number): SourcePage[] => [
  {
    cells: [
      ...lineOf(["", "", "", "", "ビタミン"], vitaminLine),
      ...lineOf(["品名", "熱量", "", "", "Ａ"], vitaminLine + 1),
      ...lineOf(["見本丼", "650", "", "", "35"], vitaminLine + 2),
      ...lineOf(["品名", "熱量", "P", "F", "C"], shortLine),
      ...lineOf(["見本そば", "410", "15.3", "9.4", "66.1"], shortLine + 1),
    ],
  },
];
const stackedRows: NonEmpty<MenuRow> = [
  createRow({ kcal: 650, others: [{ nutrient: "ビタミンA", amount: 35, unit: "μg" }] }),
  createRow({ name: "見本そば", kcal: 410, protein: 15.3, fat: 9.4, carbohydrate: 66.1 }),
];

const unclearGroupPages = [
  {
    cells: [
      ...lineOf(["品名", "熱量", "たんぱく質", "脂質", "ビタミン"], 0),
      ...lineOf(["", "", "", "", "Ａ", "Ｃ"], 1),
      ...lineOf(["見本丼", "650", "20.1", "15.2", "35", "23"], 2),
    ],
  },
];
const unclearGroupRow = createRow({ kcal: 650, protein: 20.1, fat: 15.2, carbohydrate: 23 });
