import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourcePage } from "../source-page";
import { checkTable, createRow, lineOf, listReasons, table } from "./testing/check-table";
import { cell } from "./testing/create-sample-table";

describe("品名の無い行を、どの品の行と読むか", () => {
  describe("品名が、大きさの行の1行目にだけある表", () => {
    test("2行目からも、上の品名の行として受けること", () => {
      expect(topAlignedSources.map((source) => checkTable(source, udonRows))).toMatchObject(
        topAlignedSources.map(() => ({ rejectedRows: [], unreadRows: { count: 0 } })),
      );
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(topAlignedSources.flatMap((source) => listMissedMistakes(source, udonRows))).toEqual(
        [],
      );
    });

    test("あいだに、書き出していない品名があるときは、その下の行を上の品の行としないこと", () => {
      const [first, , large] = udonRows;
      const others = udonRows.slice(5);
      const stolen = udonRows.slice(3, 5).map((row) => ({ ...row, name: first.name }));
      const missed = topAlignedSources.flatMap((source) =>
        stolen.filter((row) =>
          isAccepted(source, [first, ...(large === undefined ? [] : [large]), row, ...others], row),
        ),
      );
      expect(missed).toEqual([]);
    });

    test("大きさを書き漏らした行と、行に無い言葉が書かれた行を、受けないこと", () => {
      const html = table(
        ["品名", "種類", "大きさ", "熱量"],
        ["見本カレー", "ポーク", "小", "700"],
        ["", "", "大", "900"],
        ["", "チキン", "特大", "720"],
        ["見本そば", "", "小", "410"],
        ["", "", "大", "560"],
      );
      const [small, curry, ...soba] = curryRows;
      expect(listReasons(html, [small, curry, ...soba])).toEqual([]);
      expect(listReasons(html, [{ ...curry, size: null }, small, ...soba])).toEqual([
        "name_not_on_line",
      ]);
      expect(
        listReasons(html, [{ ...curry, size: "特大", kcal: 720 }, small, curry, ...soba]),
      ).toEqual(["name_not_on_line"]);
    });

    test("左右2段の表で、隣の段の値を受けないこと", () => {
      const html = table(
        ["品名", "大きさ", "熱量", "品名", "大きさ", "熱量"],
        ["温玉見本うどん", "小", "813", "見本そば", "小", "700"],
        ["", "中", "1095", "", "中", "900"],
      );
      const rows: NonEmpty<MenuRow> = [
        createRow({ name: "温玉見本うどん", size: "小", kcal: 813 }),
        createRow({ name: "見本そば", size: "小", kcal: 700 }),
        createRow({ name: "温玉見本うどん", size: "中", kcal: 900 }),
        createRow({ name: "見本そば", size: "中", kcal: 1095 }),
      ];
      expect(listReasons(html, rows)).toEqual(["line_of_another_item", "line_of_another_item"]);
    });
  });

  describe("品名が、大きさの行の中央にある表", () => {
    test("上の品との間の行を、上の品の行として書き出したら、どこでもすべて落とすこと", () => {
      expect(centeredSources.flatMap((source) => listMissedMistakes(source, centeredRows))).toEqual(
        [],
      );
    });

    test("下にそろえたと読んでも合う並びでも、上の品の行としないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本汁", "並", "300"],
        ["", "小", "500"],
        ["見本丼", "中", "600"],
        ["", "大", "700"],
      ];
      const rows: NonEmpty<MenuRow> = [
        createRow({ name: "見本汁", size: "小", kcal: 500 }),
        createRow({ name: "見本汁", size: "並", kcal: 300 }),
        createRow({ name: "見本丼", size: "中", kcal: 600 }),
      ];
      const sources = [table(...lines), [{ cells: lines.flatMap(lineOf) }]];
      expect(sources.map((source) => listReasons(source, rows))).toEqual([
        ["name_not_on_line"],
        ["name_not_on_line"],
      ]);
    });
  });

  describe("見出しの行をはさんで、品名の置き方が変わる表", () => {
    test("見出しの行ごとに、上の品名の行か中央の品名の行として受けること", () => {
      expect(mixedSources.map((source) => listReasons(source, mixedRows))).toEqual([[], []]);
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(mixedSources.flatMap((source) => listMissedMistakes(source, mixedRows))).toEqual([]);
    });
  });

  describe("2行に折り返した品名がある表", () => {
    test("折り返した品名の間にある行を、その品の行として受けること", () => {
      expect(listReasons(wrappedSource, wrappedRows)).toEqual([]);
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(listMissedMistakes(wrappedSource, wrappedRows)).toEqual([]);
    });
  });

  describe("熱量が「-」の行がある表", () => {
    test("「-」の行も大きさの行に数えて、残りの行を受けること", () => {
      expect(dashedSources.map((source) => listReasons(source, dashedRows))).toEqual([[], []]);
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(dashedSources.flatMap((source) => listMissedMistakes(source, dashedRows))).toEqual([]);
    });
  });

  describe("品名のすぐ下に注記がある表", () => {
    test("品名と注記のまとまりが大きさの行の中央にあれば、前後のどの行も受けること", () => {
      expect(notedSources.map((source) => listReasons(source, notedRows))).toEqual(
        notedSources.map(() => []),
      );
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(notedSources.flatMap((source) => listMissedMistakes(source, notedRows))).toEqual([]);
    });
  });

  describe("品名の次の行が、注記と値だけの表", () => {
    test("すぐ上の品名の行として受けること", () => {
      expect(belowNameSources.map((source) => listReasons(source, belowNameRows))).toEqual(
        belowNameSources.map(() => []),
      );
    });

    test("ほかの行の値か、ほかの行の品名を書いた行を、どこでもすべて落とすこと", () => {
      expect(
        belowNameSources.flatMap((source) => listMissedMistakes(source, belowNameRows)),
      ).toEqual([]);
    });

    test("注記の印の無い行と、間に別の品名がある行を、上の品名の行としないこと", () => {
      const sources = ["とんかつの場合", "見本カレー(辛口) ＊並の場合"].map((text) =>
        table(["品名", "熱量"], ["チキン見本カレー", ""], [text, "1,255"], ["見本そば", "410"]),
      );
      expect(
        sources.map((html) =>
          listReasons(html, [
            createRow({ name: "チキン見本カレー", kcal: 1255 }),
            createRow({ name: "見本そば", kcal: 410 }),
          ]),
        ),
      ).toEqual([["name_not_on_line"], ["name_not_on_line"]]);
    });
  });
});

const listMissedMistakes = (source: string | SourcePage[], rows: NonEmpty<MenuRow>): string[] =>
  rows.flatMap((row, index) =>
    rows.flatMap((other, position) =>
      [
        { ...other, name: row.name, size: row.size },
        { ...other, name: row.name },
        { ...other, size: row.size ?? other.size },
      ]
        .filter(({ name, size }) => name !== other.name || size !== other.size)
        .flatMap((mistake) =>
          [index, position].flatMap((replaced) =>
            isAccepted(source, replaceRow(rows, replaced, mistake), mistake)
              ? [`${mistake.name} ${mistake.size} ${mistake.kcal}`]
              : [],
          ),
        ),
    ),
  );

const replaceRow = (
  [first, ...rest]: NonEmpty<MenuRow>,
  replaced: number,
  row: MenuRow,
): NonEmpty<MenuRow> =>
  replaced === 0 ? [row, ...rest] : [first, ...rest.with(replaced - 1, row)];

const isAccepted = (
  source: string | SourcePage[],
  rows: NonEmpty<MenuRow>,
  { name, size }: MenuRow,
): boolean =>
  !checkTable(source, rows).rejectedRows.some((row) => row.name === name && row.size === size);

type Item = { name: string; sizes: readonly string[] };

const createRows = (items: readonly Item[]): NonEmpty<MenuRow> => {
  const [first, ...rest] = items
    .flatMap(({ name, sizes }) => sizes.map((size) => ({ name, size })))
    .map(({ name, size }, index) =>
      createRow({ name, size, kcal: 413 + index * 37, salt: 1.1 + index }),
    );
  if (first === undefined) throw new Error("見本の品が無い");
  return [first, ...rest];
};

const headings = ["品名", "大きさ", "熱量(kcal)", "食塩相当量(g)"];
const toValues = ({ size, kcal, salt }: MenuRow): string[] => [size ?? "", `${kcal}`, `${salt}`];

const udonRows = createRows([
  { name: "温玉見本うどん", sizes: ["小", "中", "大"] },
  { name: "見本そば", sizes: ["小", "中"] },
  { name: "見本丼", sizes: ["小", "中", "大"] },
  { name: "見本汁", sizes: ["小"] },
  { name: "チーズ見本丼", sizes: ["小", "中", "大"] },
]);
const topAlignedLines = [
  headings,
  ...udonRows.map((row, index) => [
    udonRows[index - 1]?.name === row.name ? "" : row.name,
    ...toValues(row),
  ]),
];
const topAlignedSources = [table(...topAlignedLines), [{ cells: topAlignedLines.flatMap(lineOf) }]];

const curryRows: [MenuRow, MenuRow, ...MenuRow[]] = [
  createRow({ name: "見本カレー", size: "小", kcal: 700 }),
  createRow({ name: "見本カレー", size: "大", kcal: 900 }),
  createRow({ name: "見本そば", size: "小", kcal: 410 }),
  createRow({ name: "見本そば", size: "大", kcal: 560 }),
];

const centeredItems = [
  { name: "見本汁", sizes: ["並"] },
  { name: "見本丼", sizes: ["小", "中", "大"] },
  { name: "見本そば", sizes: ["並"] },
  { name: "チーズ見本丼", sizes: ["小", "中", "大"] },
];
const centeredRows = createRows(centeredItems);
const centeredLines = [
  headings,
  ...centeredRows.map((row) => [
    ["並", "中"].includes(row.size ?? "") ? row.name : "",
    ...toValues(row),
  ]),
];
const centeredSources = [table(...centeredLines), [{ cells: centeredLines.flatMap(lineOf) }]];

const mixedRows = createRows([
  { name: "チーズ見本焼き", sizes: ["小", "並", "大"] },
  { name: "見本丼", sizes: ["小", "並", "大"] },
  { name: "見本定食", sizes: ["小盛", "並盛", "大盛"] },
  { name: "見本そば", sizes: ["小盛", "並盛", "大盛"] },
]);
const mixedNameLines = new Set([0, 3, 7, 10]);
const mixedLines = mixedRows.map((row, index) => [
  mixedNameLines.has(index) ? row.name : "",
  ...toValues(row),
]);
const mixedTable = [headings, ...mixedLines.slice(0, 6), headings, ...mixedLines.slice(6)];
const mixedSources = [table(...mixedTable), [{ cells: mixedTable.flatMap(lineOf) }]];

const wrappedRows = createRows([
  { name: "チーズ見本うどん", sizes: ["小", "並", "中", "大", "特", "超特"] },
  { name: "温玉見本定食", sizes: ["並盛"] },
  { name: "見本汁", sizes: ["並盛"] },
]);
const wrappedSource: SourcePage[] = [
  {
    cells: [
      ...lineOf(headings, 0),
      ...wrappedRows.flatMap((row, index) => lineOf(["", ...toValues(row)], index + 1)),
      cell("チーズ見本うどん", 0, 1),
      cell("温玉見", 0, 6.55),
      cell("本定食", 0, 7.45),
      cell("見本汁", 0, 8),
    ],
  },
];

const allDashedRows = createRows([
  { name: "見本うどん", sizes: ["小", "並", "大", "特"] },
  { name: "見本丼", sizes: ["小", "並", "大"] },
  { name: "見本汁", sizes: ["小"] },
]);
const isDashed = ({ name, size }: MenuRow): boolean => name === "見本うどん" && size === "並";
const [firstDashedRow, ...restDashedRows] = allDashedRows;
const dashedRows: NonEmpty<MenuRow> = [
  firstDashedRow,
  ...restDashedRows.filter((row) => !isDashed(row)),
];
const dashedLines = [
  headings,
  ...allDashedRows.map((row, index) => [
    allDashedRows[index - 1]?.name === row.name ? "" : row.name,
    ...(isDashed(row) ? [row.size ?? "", "-", "-"] : toValues(row)),
  ]),
];
const dashedSources = [table(...dashedLines), [{ cells: dashedLines.flatMap(lineOf) }]];

const notedRows = createRows([
  { name: "見本汁", sizes: ["並"] },
  { name: "見本丼", sizes: ["小", "並", "中", "大", "特", "超特"] },
  { name: "見本そば", sizes: ["並"] },
  { name: "チーズ見本丼", sizes: ["小", "並", "中", "大"] },
]);
const notedValueCells = notedRows.flatMap((row, index) =>
  lineOf(["", ...toValues(row)], index + 1),
);
const notedSources: SourcePage[][] = [
  [
    ["見本丼", 4, 5],
    ["チーズ見本丼", 10, 11],
  ],
  [
    ["見本丼", 3.6, 5.4],
    ["チーズ見本丼", 9.7, 11.3],
  ],
].map((noted) => [
  {
    cells: [
      ...lineOf(headings, 0),
      ...notedValueCells,
      cell("見本汁", 0, 1),
      cell("見本そば", 0, 8),
      ...noted.flatMap(([name, nameLine, noteLine]) => [
        cell(String(name), 0, Number(nameLine)),
        cell("※ご飯の量", 0, Number(noteLine)),
      ]),
    ],
  },
]);

const belowNameRows: NonEmpty<MenuRow> = [
  createRow({ name: "見本カレー", kcal: 900, salt: 3.1 }),
  createRow({ name: "チキン見本カレー", size: "普通(300g)", kcal: 1255, salt: 4.2 }),
  createRow({ name: "見本そば", kcal: 410, salt: 2.5 }),
  createRow({ name: "ロース見本カレー", kcal: 1320, salt: 4.6 }),
];
const noteWithSize = "＊ソース、ライス量「普通(300g)」の場合";
const belowNameLines = [
  ["品名", "熱量", "食塩"],
  ["見本カレー", "900", "3.1"],
  ["チキン見本カレー"],
  [noteWithSize, "1,255", "4.2"],
  ["見本そば", "410", "2.5"],
  ["ロース見本カレー"],
  ["＊ソースをかけた場合", "1,320", "4.6"],
];
const belowNameSources = [table(...belowNameLines), [{ cells: belowNameLines.flatMap(lineOf) }]];
