import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourcePage } from "../source-page";
import { checkTable, createRow, lineOf, listReasons, table } from "./testing/check-table";
import { cell } from "./testing/create-sample-table";

describe("栄養の列の並びと、照らし合わせ", () => {
  describe("熱量・たんぱく質・脂質・炭水化物・食塩の順でない表", () => {
    test("見出しで列が分かれば、どの順でも受け、書き漏らしに数えないこと", () => {
      const reports = orders.flatMap((order) =>
        createSources(order).map((source) => checkTable(source, rows)),
      );
      expect(reports.map(({ rejectedRows, unreadRows }) => ({ rejectedRows, unreadRows }))).toEqual(
        reports.map(() => ({ rejectedRows: [], unreadRows: { count: 0, examples: [] } })),
      );
    });

    test("2つの栄養の値を入れ替えた行を、どの順でもすべて落とすこと", () => {
      const missed = orders.flatMap((order) =>
        createSources(order).flatMap((source) =>
          listSwaps(first).filter((swapped) => isAccepted(source, [swapped, ...rest])),
        ),
      );
      expect(missed).toEqual([]);
    });

    test("隣の品の値が1つ混じった行を落とすこと", () => {
      const missed = orders.flatMap((order) =>
        createSources(order).flatMap((source) =>
          nutrients
            .map((nutrient) => ({ ...first, [nutrient]: second[nutrient] }))
            .filter((mixed) => isAccepted(source, [mixed, ...rest])),
        ),
      );
      expect(missed).toEqual([]);
    });

    test("別の栄養の列の値を書いた行を、どの栄養が違ったかを理由にして落とすこと", () => {
      const html = table(
        ["品名", "熱量", "食塩相当量", "たんぱく質", "脂質", "飽和脂肪酸", "炭水化物", "糖質"],
        ["見本丼", "650", "2.5", "20.1", "15.2", "4.1", "88.3", "80.2"],
      );
      expect(listReasons(html, [first])).toEqual([]);
      expect(listReasons(html, [{ ...first, fat: 4.1 }])).toEqual(["fat_not_labeled"]);
      expect(listReasons(html, [{ ...first, carbohydrate: 80.2 }])).toEqual([
        "carbohydrate_not_labeled",
      ]);
    });

    test("大きさごとに栄養が並んでも、自分の大きさの値だけを受けること", () => {
      const [, order] = orders;
      const headingCells = headingsOf(order)
        .map((text) => `<th>${text}`)
        .join("");
      const [regular, large] = sizedRows;
      const values = [regular, large].flatMap((row) => valuesOf(row, order));
      const html = `<table><tr><th rowspan=2>品名<th colspan=5>並盛<th colspan=5>大盛</tr>
        <tr>${headingCells}${headingCells}</tr><tr><td>見本丼<td>${values.join("<td>")}</tr></table>`;
      expect(listReasons(html, [regular, large])).toEqual([]);
      const mixed = nutrients.map((nutrient) => ({ ...regular, [nutrient]: large[nutrient] }));
      expect(mixed.filter((row) => isAccepted(html, [row, large]))).toEqual([]);
    });

    test("1ページに列の順の違う表が2つあっても、それぞれの見出しの順で受けること", () => {
      const [standard, saltSecond] = orders;
      const pages = [
        {
          cells: [
            ...lineOf(["品名", ...headingsOf(standard)], 0),
            ...lineOf([first.name, ...valuesOf(first, standard)], 1),
            ...lineOf(["品名", ...headingsOf(saltSecond)], 3),
            ...lineOf([second.name, ...valuesOf(second, saltSecond)], 4),
          ],
        },
      ];
      expect(listReasons(pages, rows)).toEqual([]);
      expect(listSwaps(second).filter((row) => isAccepted(pages, [row, first]))).toEqual([]);
    });
  });

  describe("見出しで列が分からない表", () => {
    test("5つの栄養の見出しが1つのかたまりなら、決まった順に並ぶ値だけを受けること", () => {
      const joined = (order: readonly Nutrient[]) => [
        {
          cells: [
            { ...cell(headingsOf(order).join(" "), 1, 0), width: 460 },
            ...lineOf([first.name, ...valuesOf(first, order)], 1),
          ],
        },
      ];
      const [standard, saltSecond] = orders;
      expect(listReasons(joined(standard), [first])).toEqual([]);
      expect(listSwaps(first).flatMap((row) => listReasons(joined(standard), [row]))).toEqual(
        listSwaps(first).map(() => "numbers_not_on_line"),
      );
      expect(listReasons(joined(saltSecond), [first])).toEqual(["numbers_not_on_line"]);
    });
  });

  describe("炭水化物の列の無い表", () => {
    test("糖質の列があれば、炭水化物を null にした行を受けること", () => {
      expect(sugarSources.map((source) => listReasons(source, [sugarRow]))).toEqual([[], []]);
    });

    test("見出しに並べ替えのボタンの文字が続いても、炭水化物を null にした行を受けること", () => {
      const sources = sortButtons.map((button) =>
        table(
          sugarHeadings.map((heading) => `${heading}${button}`),
          sugarValues,
        ),
      );
      expect(sources.map((source) => listReasons(source, [sugarRow]))).toEqual(
        sources.map(() => []),
      );
    });

    test("並べ替えのボタンの文字のほかにも続きがある見出しは、炭水化物の列かもしれないと見て落とすこと", () => {
      const sources = sortButtons.flatMap((button) =>
        ["糖質+食物繊維", "炭水化物(糖質)", "炭水化物", "糖質(カーボ)", "カーボ"].map((heading) =>
          table(
            [...sugarHeadings, heading].map((text) => `${text}${button}`),
            [...sugarValues, "88.3"],
          ),
        ),
      );
      expect(sources.map((source) => listReasons(source, [sugarRow]))).toEqual(
        sources.map(() => ["macronutrients_partly_omitted"]),
      );
    });

    test("糖質を書き漏らした行と、別の列の値を糖質に書いた行を落とすこと", () => {
      const [sugar, fiber] = sugarRow.others;
      expect(
        sugarSources.map((source) => [
          ...listReasons(source, [{ ...sugarRow, others: [] }]),
          ...listReasons(source, [{ ...sugarRow, others: fiber === undefined ? [] : [fiber] }]),
          ...listReasons(source, [
            { ...sugarRow, others: sugar === undefined ? [] : [{ ...sugar, amount: 8.1 }] },
          ]),
          ...listReasons(source, [{ ...sugarRow, carbohydrate: 80.2, others: [] }]),
        ]),
      ).toEqual(
        sugarSources.map(() => [
          "macronutrients_partly_omitted",
          "macronutrients_partly_omitted",
          "macronutrients_partly_omitted",
          "carbohydrate_not_labeled",
        ]),
      );
    });

    test("たんぱく質か脂質も書き漏らした行を落とすこと", () => {
      expect(
        sugarSources.flatMap((source) =>
          [{ protein: null }, { fat: null }].flatMap((omitted) =>
            listReasons(source, [{ ...sugarRow, ...omitted }]),
          ),
        ),
      ).toEqual(Array.from({ length: 4 }, () => "macronutrients_partly_omitted"));
    });

    test("炭水化物の列があれば、書き方が違っても、値が空でも、null の行を落とすこと", () => {
      const headings = [
        "炭水化物(g)",
        "C",
        "炭水<br>化物",
        "炭水化物(糖質+食物繊維)",
        "Carbohydrate",
      ];
      const html = headings.flatMap((heading) =>
        ["88.3", "-"].map((value) =>
          table(
            [...sugarHeadings, heading],
            ["見本丼", "650", "20.1", "15.2", "80.2", "8.1", "2.5", value],
          ),
        ),
      );
      expect(html.map((source) => listReasons(source, [sugarRow]))).toEqual(
        html.map(() => ["macronutrients_partly_omitted"]),
      );
    });

    test("糖質の列が炭水化物の見出しの下にあれば、炭水化物の列があると見て落とすこと", () => {
      const html = `<table><tr><th rowspan=2>品名<th rowspan=2>熱量<th rowspan=2>たんぱく質<th rowspan=2>脂質<th colspan=2>炭水化物<th rowspan=2>食塩</tr>
        <tr><th>糖質<th>食物繊維</tr>
        <tr><td>見本丼<td>650<td>20.1<td>15.2<td>80.2<td>8.1<td>2.5</tr></table>`;
      expect(listReasons(html, [sugarRow])).toEqual(["macronutrients_partly_omitted"]);
    });

    test("何の列か分からない数字があれば、炭水化物の列かもしれないと見て落とすこと", () => {
      const unknown = [
        ["カーボ"],
        ["※炭水化物"],
        ["糖質+食物繊維"],
        ["糖質+", "食物繊維"],
        ["炭", "水", "化", "物"],
        ["価格"],
      ].flatMap((heading) =>
        ["88.3", "-"].map((value) =>
          table(
            [...sugarHeadings, heading[0] ?? ""],
            ...heading.slice(1).map((text) => [...sugarHeadings.map(() => ""), text]),
            [...sugarValues, value],
          ),
        ),
      );
      expect(unknown.map((source) => listReasons(source, [sugarRow]))).toEqual(
        unknown.map(() => ["macronutrients_partly_omitted"]),
      );
    });

    test("糖質と食物繊維の和の列を、食物繊維の値として書いた行を落とすこと", () => {
      expect(
        [["糖質+食物繊維"], ["糖質+", "食物繊維"]].map(([upper = "", lower = ""]) =>
          listReasons(
            table(
              ["品名", "熱量", "たんぱく質", "脂質", "糖質", upper, "食塩相当量"],
              ["", "", "", "", "", lower, ""],
              ["見本丼", "650", "20.1", "15.2", "80.2", "88.3", "2.5"],
            ),
            [withSumAsFiber],
          ),
        ),
      ).toEqual([["macronutrients_partly_omitted"], ["macronutrients_partly_omitted"]]);
    });

    test("品名か注記か、数字のある行に「炭水化物」と書かれていても、列が無ければ受けること", () => {
      const others = [
        ["炭水化物ひかえめ丼", "410", "15.3", "9.4", "61.2", "5.1", "3.1"],
        ["※炭水化物は公表していません"],
        ["炭水化物", "1日の目安", "300"],
      ];
      const sources = others.flatMap((line) => [
        table(sugarHeadings, sugarValues, line),
        table(line, sugarHeadings, sugarValues),
        [{ cells: [sugarHeadings, sugarValues, line].flatMap(lineOf) }],
      ]);
      expect(sources.map((source) => listReasons(source, [sugarRow]))).toEqual(
        sources.map(() => []),
      );
    });

    test("大きさが数字で書かれていても、何の列か分からない数字に数えないこと", () => {
      expect(listReasons(createSizedSugarTable("300g"), [sizedSugarRow])).toEqual([]);
    });

    test("炭水化物の見出しがあれば、値が書かれていなくても落とすこと", () => {
      const sources = ["炭水化物(g)", "C(g)", "※炭水化物", "炭水<br>化物"].map((heading) =>
        table([...sugarHeadings, heading], sugarValues),
      );
      expect(sources.map((source) => listReasons(source, [sugarRow]))).toEqual(
        sources.map(() => ["macronutrients_partly_omitted"]),
      );
    });

    test("PDF で、見出しの無い2ページ目の行も、前のページの見出しで決めること", () => {
      expect(listReasons(createSugarPages(""), [sugarRow, nextPageRow])).toEqual([]);
      expect(listReasons(createSugarPages("炭水化物"), [nextPageRow])).toEqual([
        "macronutrients_partly_omitted",
      ]);
    });
  });
});

const nutrients = ["kcal", "protein", "fat", "carbohydrate", "salt"] as const;
type Nutrient = (typeof nutrients)[number];

const headings: Record<Nutrient, string> = {
  kcal: "熱量(kcal)",
  protein: "たんぱく質(g)",
  fat: "脂質(g)",
  carbohydrate: "炭水化物(g)",
  salt: "食塩相当量(g)",
};

const orders: [readonly Nutrient[], readonly Nutrient[], ...(readonly Nutrient[])[]] = [
  nutrients,
  ["kcal", "salt", "protein", "fat", "carbohydrate"],
  ["protein", "fat", "carbohydrate", "salt", "kcal"],
  ["kcal", "carbohydrate", "fat", "protein", "salt"],
];

const first = createRow({
  kcal: 650,
  protein: 20.1,
  fat: 15.2,
  carbohydrate: 88.3,
  salt: 2.5,
});
const second = createRow({
  name: "見本そば",
  kcal: 410,
  protein: 15.3,
  fat: 9.4,
  carbohydrate: 66.1,
  salt: 3.1,
});
const rest = [second];
const sizedRows = [
  { ...first, size: "並盛" },
  { ...second, name: first.name, size: "大盛" },
] as const;
const rows: NonEmpty<MenuRow> = [first, ...rest];

const headingsOf = (order: readonly Nutrient[]): string[] =>
  order.map((nutrient) => headings[nutrient]);
const valuesOf = (row: MenuRow, order: readonly Nutrient[]): string[] =>
  order.map((nutrient) => String(row[nutrient]));

const createSources = (order: readonly Nutrient[]): (string | SourcePage[])[] => {
  const heading = ["品名", ...headingsOf(order)];
  const lines = rows.map((row) => [row.name, ...valuesOf(row, order)]);
  return [
    table(heading, ...lines),
    [
      {
        cells: [...lineOf(heading, 0), ...lines.flatMap((line, index) => lineOf(line, index + 1))],
      },
    ],
    [
      { cells: [...lineOf(heading, 0), ...lineOf(lines[0] ?? [], 1)] },
      { cells: lineOf(lines[1] ?? [], 0) },
    ],
  ];
};

const isAccepted = (source: string | SourcePage[], [row, ...others]: NonEmpty<MenuRow>): boolean =>
  !checkTable(source, [row, ...others]).rejectedRows.some(
    ({ name, size }) => name === row.name && size === row.size,
  );

const listSwaps = (row: MenuRow): MenuRow[] =>
  nutrients.flatMap((left, index) =>
    nutrients
      .slice(index + 1)
      .map((right): MenuRow => ({ ...row, [left]: row[right], [right]: row[left] })),
  );

const sugarHeadings = ["品名", "熱量", "たんぱく質", "脂質", "糖質", "食物繊維", "食塩相当量"];
const sugarValues = ["見本丼", "650", "20.1", "15.2", "80.2", "8.1", "2.5"];
const sugarSources = [
  table(sugarHeadings, sugarValues),
  [{ cells: [...lineOf(sugarHeadings, 0), ...lineOf(sugarValues, 1)] }],
];
const sortButtons = [" up down", "(g)<br>up<br>down", "▲▼", "<div>昇順</div><div>降順</div>"];
const sugarRow = createRow({
  kcal: 650,
  protein: 20.1,
  fat: 15.2,
  salt: 2.5,
  others: [
    { nutrient: "糖質", amount: 80.2, unit: "g" },
    { nutrient: "食物繊維", amount: 8.1, unit: "g" },
  ],
});

const withSumAsFiber: MenuRow = {
  ...sugarRow,
  others: [
    { nutrient: "糖質", amount: 80.2, unit: "g" },
    { nutrient: "食物繊維", amount: 88.3, unit: "g" },
  ],
};

const sizedSugarRow = { ...sugarRow, size: "300g" };
const createSizedSugarTable = (size: string): string =>
  table(sugarHeadings.toSpliced(1, 0, "大きさ"), sugarValues.toSpliced(1, 0, size));

const nextPageRow = createRow({
  name: "見本そば",
  kcal: 410,
  protein: 15.3,
  fat: 9.4,
  others: [{ nutrient: "糖質", amount: 61.2, unit: "g" }],
});
const createSugarPages = (heading: string): SourcePage[] => [
  { cells: [...lineOf([...sugarHeadings, heading], 0), ...lineOf(sugarValues, 1)] },
  { cells: lineOf(["見本そば", "410", "15.3", "9.4", "61.2"], 0) },
];
