import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { MenuCheck } from "./index";
import type { SourcePage } from "../source-page";
import {
  checkTable,
  createRow,
  createTableChecker,
  lineOf,
  listReasons,
  table,
} from "./testing/check-table";
import { cell } from "./testing/create-sample-table";

describe("品名の無い行を、どの品の行と読むか", () => {
  describe("品名が、大きさの行の1行目にだけある表", () => {
    test("2行目からも、上の品名の行として受けること", () => {
      expect(topAlignedSources.map((source) => checkTable(source, udonRows))).toMatchObject(
        topAlignedSources.map(() => ({ rejectedRows: [], unreadRows: { count: 0 } })),
      );
    });

    test("HTML の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        topAlignedSources.slice(0, 1).flatMap((source) => listMissedMistakes(source, udonRows)),
      ).toEqual([]);
    });

    test("PDF の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        topAlignedSources.slice(1, 2).flatMap((source) => listMissedMistakes(source, udonRows)),
      ).toEqual([]);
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

    test("大きさを書き漏らした行を受けないこと", () => {
      const [small, medium, large, ...others] = udonRows;
      const missed = topAlignedSources.flatMap((source) =>
        [medium, large].flatMap((row) =>
          row === undefined
            ? []
            : [
                isAccepted(source, [small, { ...row, size: null }, ...others], {
                  ...row,
                  size: null,
                }),
              ],
        ),
      );
      expect(missed).toEqual([false, false, false, false]);
    });

    test("品名の行からその行までに、行に書かれていない言葉があれば受けないこと", () => {
      const html = table(
        ["品名", "温冷", "大きさ", "熱量"],
        ["見本そば", "温", "小", "500"],
        ["", "", "中", "600"],
        ["", "冷", "並", "410"],
        ["", "", "大", "520"],
      );
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "大きさ", "熱量"], 0),
            ...lineOf(["見本丼", "小", "500"], 1),
            ...lineOf(["", "並", "410"], 2),
            { ...cell("ハーフ", 0, 2), x: 62, width: 30 },
            ...lineOf(["", "中", "520"], 3),
          ],
        },
      ];
      const [small, ...unsaid] = createSizes("見本そば", { 小: 500, 中: 600, 大: 520 });
      expect(unsaid.filter((row) => isAccepted(html, [small, ...unsaid], row))).toEqual([]);
      const half = createRow({ name: "ハーフ", size: "並", kcal: 410 });
      const [regular, ...stolen] = createSizes("見本丼", { 小: 500, 中: 520 });
      expect(
        [[], [half]].flatMap((others) =>
          stolen.filter((row) => isAccepted(pages, [regular, row, ...others], row)),
        ),
      ).toEqual([]);
    });

    test("品名の行に書かれた言葉が欄の名前なら、下の行も受けること", () => {
      const html = table(
        ["欄", "品名", "大きさ", "熱量"],
        ["麺類", "見本そば", "小", "500"],
        ["", "", "中", "600"],
      );
      const rows = createSizes("見本そば", { 小: 500, 中: 600 });
      const [small, medium = small] = rows;
      expect(
        listReasons(html, [
          { ...small, section: "麺類" },
          { ...medium, section: "麺類" },
        ]),
      ).toEqual([]);
      expect(listReasons(html, rows)).toEqual(["name_not_on_line"]);
    });

    test("欄の名前だけの行をはさんでも、上の品名の行として受け、別の欄の品の行としないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本丼", "小", "500"],
        ["", "大", "700"],
        ["麺類"],
        ["見本そば", "小", "410"],
        ["", "大", "520"],
        ["飲み物"],
        ["見本茶", "並", "5"],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本丼", { 小: 500, 大: 700 }),
        ...createSizes("見本そば", { 小: 410, 大: 520 }),
        ...createSizes("見本茶", { 並: 5 }),
      ];
      const sources = [table(...lines), [{ cells: lines.flatMap(lineOf) }]];
      expect(sources.map((source) => listReasons(source, rows))).toEqual([[], []]);
      expect(sources.flatMap((source) => listMissedMistakes(source, rows))).toEqual([]);
    });

    test("ページをまたいでも、最後の行に品名が無ければ、上の品名の行として受けること", () => {
      const pages = splitPages(topAlignedLines, [9]);
      expect(listReasons(pages, udonRows)).toEqual([]);
      expect(listMissedMistakes(pages, udonRows)).toEqual([]);
      expect(listReasons(splitPages(topAlignedLines, [3]), udonRows)).toEqual(["name_not_on_line"]);
    });

    test("書き出していない言葉のすぐ下の品名は、折り返した品名の続きかもしれないので、下の行を受けないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["チーズ", "並", "300"],
        ["見本丼", "中", "400"],
        ["", "大", "500"],
      ];
      const rows = createSizes("見本丼", { 中: 400, 大: 500, 並: 700 });
      expect(isAccepted(table(...lines), rows, rows[1] ?? rows[0])).toBe(false);
    });

    test("書き出していない大きさの行を、品名と読み違えないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本汁", "並", "300"],
        ["", "小", "500"],
        ["見本丼", "中", "600"],
        ["", "特盛", "700"],
        ["", "大", "800"],
        ["", "超特", "900"],
        ["見本そば", "並", "410"],
        ["", "大", "520"],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本汁", { 並: 300, 小: 500 }),
        ...createSizes("見本丼", { 中: 600, 大: 800, 超特: 900 }),
        ...createSizes("見本そば", { 並: 410, 大: 520 }),
      ];
      expect(isAccepted(table(...lines), rows, rows[1] ?? rows[0])).toBe(false);
    });

    test("書き出していない大きさの行のあるページの前で、上の品の行と決めないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本丼", "小", "500"],
        ["", "中", "600"],
        ["", "特盛", "700"],
        ["見本汁", "並", "300"],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本丼", { 小: 500, 中: 600 }),
        ...createSizes("見本汁", { 並: 300 }),
      ];
      expect(isAccepted(splitPages(lines, [3]), rows, rows[1] ?? rows[0])).toBe(false);
    });

    test("上の品名と同じ言葉を並べた別の品の行を、上の品の行から受けないこと", () => {
      const html = table(
        ["品名", "大きさ", "熱量"],
        ["丼(豚)", "並", "400"],
        ["豚丼", "小", "500"],
        ["", "中", "600"],
      );
      const [small, ...others] = createSizes("豚丼", { 小: 500, 中: 600 });
      const regular = createRow({ name: "丼(豚)", size: "並", kcal: 400 });
      expect(listReasons(html, [small, ...others, regular])).toEqual([]);
      const stolen = createRow({ name: "丼(豚)", size: "中", kcal: 600 });
      expect(isAccepted(html, [small, stolen, regular], stolen)).toBe(false);
    });

    test("書き出していない品名の行に、栄養の名前に似た言葉か数字があっても、見出しと読み違えないこと", () => {
      const rows = createSizes("見本丼", { 小: 500, 中: 600, 大: 700 });
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本丼", "小", "500"],
        ["", "中", "600"],
        ["", "大", "700"],
      ];
      const accepted = [["カロリーオフ丼"], ["新作丼", "", "", "3"]].map((texts) =>
        isAccepted(
          [{ cells: [...lines.flatMap(lineOf), ...lineOf(texts, 2.5)] }],
          rows,
          rows[1] ?? rows[0],
        ),
      );
      expect(accepted).toEqual([false, false]);
    });

    test("値に単位が付いていても、値が「ー」でも、値の右に備考があっても、受けること", () => {
      const lines = [
        ["品名", "大きさ", "熱量", "脂質", "カリウム", "食塩相当量", "備考"],
        ["見本丼", "小", "500kcal", "ー", "90mg", "2.1g", "辛口"],
        ["", "中", "600kcal", "ー", "91mg", "2.6g", ""],
        ["", "大", "700kcal", "ー", "92mg", "3.1g", ""],
        ["見本汁", "小", "50kcal", "ー", "93mg", "1.1g", ""],
        ["", "中", "60kcal", "ー", "94mg", "1.2g", ""],
        ["", "大", "70kcal", "ー", "95mg", "1.3g", ""],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本丼", { 小: 500, 中: 600, 大: 700 }),
        ...createSizes("見本汁", { 小: 50, 中: 60, 大: 70 }),
      ];
      const salted = rows.map((row, index) => ({
        ...row,
        salt: [2.1, 2.6, 3.1, 1.1, 1.2, 1.3][index] ?? null,
      }));
      const [first = rows[0], ...rest] = salted;
      const sources = [table(...lines), [{ cells: lines.flatMap(lineOf) }]];
      expect(sources.map((source) => listReasons(source, [first, ...rest]))).toEqual([[], []]);
      expect(sources.flatMap((source) => listMissedMistakes(source, [first, ...rest]))).toEqual([]);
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

    test("左右の段の高さがずれた PDF で、隣の段の値を受けないこと", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "大きさ", "熱量"], 0),
            ...placeRight(["品名", "大きさ", "熱量"], 0),
            ...lineOf(["見本丼", "小", "500"], 1),
            ...placeRight(["見本そば", "小", "410"], 1.6),
            ...lineOf(["", "中", "600"], 2.2),
          ],
        },
      ];
      const [large, regular] = [
        createRow({ size: "小", kcal: 500 }),
        createRow({ name: "見本そば", size: "小", kcal: 410 }),
      ];
      const stolen = createRow({ name: "見本そば", size: "中", kcal: 600 });
      expect(isAccepted(pages, [large, regular, stolen], stolen)).toBe(false);
    });
  });

  describe("品名が、大きさの行の最後の行にだけある表", () => {
    test("品名の無い行を、上の品名の行として書き出したら、すべて落とすこと", () => {
      const misread = bottomAlignedRows.map((row, index) => {
        const above = bottomAlignedRows.slice(0, index).findLast((_, at) => isLastSize(at));
        return isLastSize(index) || above === undefined ? row : { ...row, name: above.name };
      });
      const stolen = misread.filter((row, index) => row !== bottomAlignedRows[index]);
      const [first, ...others] = misread;
      expect(stolen).toHaveLength(3);
      expect(
        bottomAlignedSources.flatMap((source) =>
          stolen.filter((row) => isAccepted(source, [first ?? row, ...others], row)),
        ),
      ).toEqual([]);
    });

    test("大きさの行がページをまたいでも、上の品名の行と読まないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本丼", "並", "300"],
        ["", "小", "500"],
        ["見本そば", "大", "700"],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本丼", { 並: 300, 小: 500 }),
        ...createSizes("見本そば", { 大: 700 }),
      ];
      const sources = [[], [3]].flatMap((cuts) => [splitPages(lines, cuts)]);
      expect(sources.map((pages) => listReasons(pages, rows))).toEqual([
        ["name_not_on_line"],
        ["name_not_on_line"],
      ]);
    });
  });

  describe("品名が、大きさの行の中央にある表", () => {
    test("HTML の表で、上の品との間の行を、上の品の行として書き出したら、どこでもすべて落とすこと", () => {
      expect(
        centeredSources.slice(0, 1).flatMap((source) => listMissedMistakes(source, centeredRows)),
      ).toEqual([]);
    });

    test("PDF の表で、上の品との間の行を、上の品の行として書き出したら、どこでもすべて落とすこと", () => {
      expect(
        centeredSources.slice(1, 2).flatMap((source) => listMissedMistakes(source, centeredRows)),
      ).toEqual([]);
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

    test("偶数の行のまとまりで、品名が中央のすぐ上の行にあっても、上の品の行としないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本汁", "並", "300"],
        ["", "小", "500"],
        ["見本丼", "中", "600"],
        ["", "大", "700"],
        ["", "特", "800"],
      ];
      const rows = createSizes("見本汁", { 並: 300, 小: 500 });
      const others = createSizes("見本丼", { 中: 600, 大: 700, 特: 800 });
      expect(listReasons(table(...lines), [...rows, ...others]).length).toBeGreaterThan(0);
      expect(isAccepted(table(...lines), [...rows, ...others], rows[1] ?? rows[0])).toBe(false);
    });

    test("品名の隣の列に、品名にも行にも無い言葉があっても、中央の品名の行として受けること", () => {
      const lines = [
        ["品名", "温冷", "大きさ", "熱量"],
        ["", "温", "並", "500"],
        ["見本そば", "冷", "中", "600"],
        ["", "", "特", "700"],
      ];
      const rows = createSizes("見本そば", { 並: 500, 中: 600, 特: 700 });
      expect(listReasons([{ cells: lines.flatMap(lineOf) }], rows)).toEqual([]);
    });

    test("中央の品名の行がページをまたいでも、上の品の行としないこと", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本汁", "並", "300"],
        ["", "小", "500"],
        ["見本丼", "中", "600"],
        ["", "大", "700"],
        ["", "小", "410"],
        ["見本そば", "中", "520"],
        ["", "大", "630"],
      ];
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("見本汁", { 並: 300, 小: 500 }),
        ...createSizes("見本丼", { 中: 600, 大: 700, 小: 410 }),
        ...createSizes("見本そば", { 中: 520, 大: 630 }),
      ];
      expect(isAccepted(splitPages(lines, [6]), rows, rows[1] ?? rows[0])).toBe(false);
    });
  });

  describe("見出しの行をはさんで、品名の置き方が変わる表", () => {
    test("見出しの行ごとに、上の品名の行か中央の品名の行として受けること", () => {
      expect(mixedSources.map((source) => listReasons(source, mixedRows))).toEqual([[], []]);
    });

    test("HTML の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        mixedSources.slice(0, 1).flatMap((source) => listMissedMistakes(source, mixedRows)),
      ).toEqual([]);
    });

    test("PDF の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        mixedSources.slice(1, 2).flatMap((source) => listMissedMistakes(source, mixedRows)),
      ).toEqual([]);
    });
  });

  describe("2行に折り返した品名がある表", () => {
    test("折り返した品名の間にある行を、その品の行として受けること", () => {
      expect(listReasons(wrappedSource, wrappedRows)).toEqual([]);
    });

    test("ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(listMissedMistakes(wrappedSource, wrappedRows)).toEqual([]);
    });

    test("折り返した2行目が値の行に重なり、ほかの品名と同じでも、その品の行としないこと", () => {
      const pages = createWrappedPages([
        ["サラダ", 1],
        ["チーズ", 2.05],
        ["見本丼", 2.95],
        ["見本丼", 5],
      ]);
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("サラダ", { 並: 100 }),
        ...createSizes("チーズ見本丼", { 並: 300, 中: 400 }),
        ...createSizes("見本丼", { 大: 500, 並: 700 }),
      ];
      const large = createRow({ size: "大", kcal: 500 });
      expect(isAccepted(pages, rows, large)).toBe(false);
    });

    test("行が1つだけの表でも、折り返した品名の行として受けること", () => {
      const lines = [
        ["品名", "大きさ", "熱量"],
        ["見本", "超特", "900"],
      ];
      const pages = [{ cells: [...lines.flatMap(lineOf), cell("カレー", 0, 1.5)] }];
      expect(listReasons(pages, createSizes("見本カレー", { 超特: 900 }))).toEqual([]);
    });

    test("折り返した品名の両側の行を、その品の行として受けること", () => {
      const pages = createWrappedPages(
        [
          ["サラダ", 1],
          ["チーズ", 3.05],
          ["見本丼", 3.95],
          ["見本丼", 6],
        ],
        [200],
      );
      const rows: NonEmpty<MenuRow> = [
        ...createSizes("サラダ", { 並: 100 }),
        ...createSizes("チーズ見本丼", { 小: 200, 並: 300, 中: 400, 大: 500 }),
        ...createSizes("見本丼", { 並: 700 }),
      ];
      expect(listReasons(pages, rows)).toEqual([]);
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

    test("1つ目の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        notedSources.slice(0, 1).flatMap((source) => listMissedMistakes(source, notedRows)),
      ).toEqual([]);
    });

    test("2つ目の表で、ほかの行の値か、ほかの行の品名か大きさを書いた行を、どこでもすべて落とすこと", () => {
      expect(
        notedSources.slice(1, 2).flatMap((source) => listMissedMistakes(source, notedRows)),
      ).toEqual([]);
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

    test("大きさを書いていない行と、大きさの場合の値でない注記の行を、受けないこと", () => {
      const [regular, large] = [
        ["※並盛の場合", "700"],
        ["※大盛の場合", "900"],
      ];
      expect(listNoteReasons([regular, large], "並盛")).toEqual([]);
      expect([
        listNoteReasons([regular, large], null),
        listNoteReasons([["※温泉卵", "700"]], null),
        listNoteReasons([["※温泉卵(並盛)", "700"]], "並盛"),
        listNoteReasons([["※特大盛の場合", "700"]], "大盛"),
        listNoteReasons([["※大盛の場合", "900"], regular], "並盛"),
        listNoteReasons([["とんかつ並盛の場合", "700"]], "並盛"),
        listNoteReasons([["見本カレー ※並盛の場合", "700"]], "並盛"),
      ]).toEqual(Array.from({ length: 7 }, () => ["name_not_on_line"]));
    });

    test("注記の行が1つだけの品は、大きさを書いていない行も受けること", () => {
      const rows = belowNameRows.map((row) => ({ ...row, size: null }));
      const [first = belowNameRows[0], ...others] = rows;
      expect(belowNameSources.map((source) => listReasons(source, [first, ...others]))).toEqual(
        belowNameSources.map(() => []),
      );
      expect(
        belowNameSources.flatMap((source) => listMissedMistakes(source, [first, ...others])),
      ).toEqual([]);
    });

    test("注記の大きさが並・普通でなければ、大きさを書いていない行を受けないこと", () => {
      expect(["並", "並盛", "普通", "普通(300g)"].map(listReasonsWithoutSize)).toEqual([
        [],
        [],
        [],
        [],
      ]);
      expect(["大盛", "特盛", "小", "S"].map(listReasonsWithoutSize)).toEqual(
        Array.from({ length: 4 }, () => ["name_not_on_line"]),
      );
    });

    test("注記の行がほかにあるか、注記に大きさのほかの品があれば、大きさを書いていない行を受けないこと", () => {
      const large = ["※大盛の場合", "900"];
      const sources = [
        table(...singleNoteLines, large),
        table(...singleNoteLines, ["※器は別売り"], large),
        table(...singleNoteLines, ["", "900"]),
        table(...singleNoteLines, ["大", "900"]),
        [
          { cells: singleNoteLines.flatMap(lineOf) },
          { cells: [["品名", "熱量"], large].flatMap(lineOf) },
        ],
        ...["※温泉卵の場合", "※温泉卵、並盛の場合", "※見本そば、ライス量「普通」の場合"].map(
          (note) => table(["品名", "熱量"], ["見本丼"], [note, "700"], ["見本そば", "410"]),
        ),
      ];
      const rows: NonEmpty<MenuRow> = [
        createRow({ kcal: 700 }),
        createRow({ name: "見本そば", kcal: 410 }),
      ];
      expect(isAccepted(table(...singleNoteLines), rows, rows[0])).toBe(true);
      expect(sources.map((source) => isAccepted(source, rows, rows[0]))).toEqual(
        sources.map(() => false),
      );
    });

    test("品名が折り返しの続きかもしれないときは、受けないこと", () => {
      const html = table(["品名", "熱量"], ["チーズ"], ["見本丼"], ["※並盛の場合", "700"]);
      expect(listReasons(html, createSizes("見本丼", { 並盛: 700 }))).toEqual(["name_not_on_line"]);
    });
  });
});

const listReasonsWithoutSize = (sizeInNote: string) =>
  listNoteReasons([[`※${sizeInNote}の場合`, "700"]], null);

const placeRight = (texts: readonly string[], line: number) =>
  lineOf(texts, line).map((moved) => ({ ...moved, x: moved.x + 300 }));

const listNoteReasons = (notes: readonly (readonly string[])[], size: string | null): string[] =>
  listReasons(table(["品名", "熱量"], ["見本丼"], ...notes), [createRow({ size, kcal: 700 })]);

const listMissedMistakes = (source: string | SourcePage[], rows: NonEmpty<MenuRow>): string[] => {
  const check = createTableChecker(source);
  return rows.flatMap((row, index) =>
    rows.flatMap((other, position) => {
      const namesAndSizes = new Map(
        [
          { name: row.name, size: row.size },
          { name: row.name, size: other.size },
          { name: other.name, size: row.size ?? other.size },
        ].map((written) => [JSON.stringify(written), written]),
      );
      return [...namesAndSizes.values()]
        .filter(({ name, size }) => name !== other.name || size !== other.size)
        .map((written) => ({ ...other, ...written }))
        .flatMap((mistake) =>
          [...new Set([index, position])].flatMap((replaced) =>
            isRowAccepted(check(replaceRow(rows, replaced, mistake)), mistake)
              ? [`${mistake.name} ${mistake.size} ${mistake.kcal}`]
              : [],
          ),
        );
    }),
  );
};

const replaceRow = (
  [first, ...rest]: NonEmpty<MenuRow>,
  replaced: number,
  row: MenuRow,
): NonEmpty<MenuRow> =>
  replaced === 0 ? [row, ...rest] : [first, ...rest.with(replaced - 1, row)];

const isAccepted = (
  source: string | SourcePage[],
  rows: NonEmpty<MenuRow>,
  row: MenuRow,
): boolean => isRowAccepted(checkTable(source, rows), row);

const isRowAccepted = ({ rejectedRows }: MenuCheck, { name, size }: MenuRow): boolean =>
  !rejectedRows.some((row) => row.name === name && row.size === size);

const createSizes = (name: string, sizes: Record<string, number>): [MenuRow, ...MenuRow[]] => {
  const [first, ...rest] = Object.entries(sizes).map(([size, kcal]) =>
    createRow({ name, size, kcal }),
  );
  if (first === undefined) throw new Error("見本の大きさが無い");
  return [first, ...rest];
};

const splitPages = (lines: readonly (readonly string[])[], cuts: readonly number[]): SourcePage[] =>
  [0, ...cuts].map((from, page) => ({
    cells: lines.slice(from, cuts[page]).flatMap((texts, index) => lineOf(texts, index)),
  }));

const createWrappedPages = (
  names: readonly (readonly [string, number])[],
  smallEnergies: readonly number[] = [],
): SourcePage[] => {
  const lines = [
    ["並", "100"],
    ...smallEnergies.map((kcal) => ["小", `${kcal}`]),
    ["並", "300"],
    ["中", "400"],
    ["大", "500"],
    ["並", "700"],
  ];
  return [
    {
      cells: [
        ...lineOf(["品名", "大きさ", "熱量"], 0),
        ...lines.flatMap((texts, index) => lineOf(["", ...texts], index + 1)),
        ...names.map(([name, line]) => cell(name, 0, line)),
      ],
    },
  ];
};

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

const bottomAlignedRows = createRows([
  { name: "見本汁", sizes: ["並"] },
  { name: "見本丼", sizes: ["小", "大"] },
  { name: "見本そば", sizes: ["中", "特", "並"] },
]);
const isLastSize = (index: number): boolean =>
  bottomAlignedRows[index]?.name !== bottomAlignedRows[index + 1]?.name;
const bottomAlignedLines = [
  headings,
  ...bottomAlignedRows.map((row, index) => [isLastSize(index) ? row.name : "", ...toValues(row)]),
];
const bottomAlignedSources = [
  table(...bottomAlignedLines),
  [{ cells: bottomAlignedLines.flatMap(lineOf) }],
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
  { name: "見本汁", sizes: ["並"] },
  { name: "見本うどん", sizes: ["小", "並", "大", "特"] },
  { name: "見本丼", sizes: ["小", "並", "大"] },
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
].map((noted, index) => [
  {
    cells: [
      ...lineOf(headings, 0),
      ...notedValueCells,
      cell("見本汁", 0, 1),
      cell("見本そば", 0, 8),
      ...noted.flatMap(([name, nameLine, noteLine]) => [
        cell(String(name), 0, Number(nameLine)),
        cell(index === 0 ? "※ご飯の量" : "＊ご飯の量", 0, Number(noteLine)),
      ]),
    ],
  },
]);

const belowNameRows: NonEmpty<MenuRow> = [
  createRow({ name: "見本カレー", kcal: 900, salt: 3.1 }),
  createRow({ name: "チキン見本カレー", size: "普通(300g)", kcal: 1255, salt: 4.2 }),
  createRow({ name: "見本そば", kcal: 410, salt: 2.5 }),
  createRow({ name: "ロース見本カレー", size: "並盛", kcal: 1320, salt: 4.6 }),
];
const singleNoteLines = [["品名", "熱量"], ["見本丼"], ["※並盛の場合", "700"]];
const noteWithSize = "＊ソース、ライス量「普通(300g)」の場合";
const belowNameLines = [
  ["品名", "熱量", "食塩"],
  ["見本カレー", "900", "3.1"],
  ["チキン見本カレー"],
  [noteWithSize, "1,255", "4.2"],
  ["見本そば", "410", "2.5"],
  ["ロース見本カレー"],
  ["＊並盛の場合", "1,320", "4.6"],
];
const belowNameSources = [table(...belowNameLines), [{ cells: belowNameLines.flatMap(lineOf) }]];
