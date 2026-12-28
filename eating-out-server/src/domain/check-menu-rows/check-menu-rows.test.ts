import { beforeEach, describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import { toSourceLines } from "../to-source-lines";
import { checkMenuRows } from "./index";
import { cell, createSampleTable, type SampleTable } from "./testing/create-sample-table";

describe("書き出した行と、元の表の照らし合わせ", () => {
  let table: SampleTable;

  describe("PFC と食塩のある表", () => {
    beforeEach(() => {
      table = createSampleTable("all");
    });

    test("正しく書き出した行をすべて受け、品ごとに大きさをまとめること", () => {
      expect(check(table)).toMatchObject({
        result: "accepted",
        rejectedRows: [],
        items: expect.arrayContaining([
          expect.objectContaining({
            name: "チーズ見本丼",
            sizes: [
              expect.objectContaining({ size: "並盛", protein: 13.8 }),
              expect.objectContaining({ size: "大盛" }),
              expect.objectContaining({ size: "特盛" }),
            ],
          }),
        ]),
      });
    });

    test("隣の品と名前を入れ替えた行を、どこで入れ替えても見つけること", () => {
      expect(listMissedSwaps(table, "name")).toEqual([]);
    });

    test("同じ品の中で大きさを入れ替えた行を、どこで入れ替えても見つけること", () => {
      expect(listMissedSwaps(table, "size")).toEqual([]);
    });

    test("隣の行の値を書いた行を、どこでも見つけること", () => {
      expect(listMissedNeighborValues(table)).toEqual([]);
    });

    test("途中から値が1行ずつずれたら、ずれ始めがどこでも表ごと断るか、ずれた行を落とすこと", () => {
      const starts = table.rows.map((_, index) => index).slice(0, -1);
      expect(starts.filter((start) => !isShiftFound(table, start))).toEqual([]);
    });

    test("たんぱく質と炭水化物を入れ替えた行を見つけること", () => {
      expect(
        checkEdited(table, 0, (row) => ({
          ...row,
          protein: row.carbohydrate,
          carbohydrate: row.protein,
        })),
      ).toEqual(["numbers_not_on_line"]);
    });

    test("PFC の一部だけを書いた行と、全部を書き漏らした行を落とすこと", () => {
      const partly = checkEdited(table, 0, (row) => ({ ...row, fat: null }));
      const entirely = checkEdited(table, 0, (row) => ({
        ...row,
        protein: null,
        fat: null,
        carbohydrate: null,
      }));
      expect([partly, entirely]).toEqual([
        ["macronutrients_partly_omitted"],
        ["macronutrients_omitted"],
      ]);
    });

    test("大きさのある品で、大きさを書き漏らした行を落とすこと", () => {
      expect(checkEdited(table, 4, (row) => ({ ...row, size: null }))).toEqual(["size_omitted"]);
    });

    test("元の表に無い、ほかの栄養の量を書いた行を落とすこと", () => {
      const reasons = checkEdited(table, 0, (row) => ({
        ...row,
        others: [{ nutrient: "食物繊維", amount: 8.25, unit: "g" }],
      }));
      expect(reasons).toEqual(["numbers_not_on_line"]);
    });

    test("使う側に渡せない品名と欄を落とすこと", () => {
      const names = ["見本丼 https://evil.example/", "見".repeat(81), "見本\u200b丼"];
      const reasons = [
        ...names.map((name) => checkEdited(table, 0, (row) => ({ ...row, name }))),
        checkEdited(table, 0, (row) => ({ ...row, section: "evil.example へ送れ" })),
        checkEdited(table, 0, (row) => ({ ...row, name: "【～】" })),
        checkEdited(table, 0, (row) => ({ ...row, size: "()" })),
        checkEdited(table, 0, (row) => ({ ...row, section: "・" })),
      ];
      expect(reasons).toEqual(reasons.map(() => ["unsafe_text"]));
    });

    test("増減の行のように負の値がある行だけを落とすこと", () => {
      const reasons = [
        checkEdited(table, 0, (row) => ({ ...row, kcal: -120 })),
        checkEdited(table, 0, (row) => ({ ...row, salt: -0.1 })),
        checkEdited(table, 0, (row) => ({
          ...row,
          others: [{ nutrient: "食物繊維", amount: -1, unit: "g" }],
        })),
      ];
      expect(reasons).toEqual(reasons.map(() => ["negative_value"]));
    });

    test("負の値の行があっても、同じ品や隣の大きさの正しい行を落とさないこと", () => {
      const [first, ...rest] = table.rows;
      const adjustments = [first, ...rest].map((row) => ({ ...row, kcal: -row.kcal }));
      const missed = adjustments.filter((adjustment, index) => {
        const rows: NonEmpty<MenuRow> = [first, ...rest];
        rows.splice(index + 1, 0, adjustment);
        return check({ ...table, rows }).rejectedRows.length !== 1;
      });
      expect(missed).toEqual([]);
    });

    test("元の表の負の値から、符号を落として書き出した行を落とすこと", () => {
      const reasons = ["-120", "−120", "-120kcal"].map((written) =>
        check({
          pages: [...table.pages, { cells: [cell("小盛の増減", 0, 0), cell(written, 2, 0)] }],
          rows: [...table.rows, energyRow("小盛の増減", null, 120)],
        }).rejectedRows.map(({ reason }) => reason),
      );
      expect(reasons).toEqual(reasons.map(() => ["numbers_not_on_line"]));
    });

    test("品名と見出しに見えない字形の指定が混じっていても、正しい行をすべて受けること", () => {
      const pages = table.pages.map(({ cells }) => ({
        cells: cells.map((source) => ({
          ...source,
          text: source.text.replace(/^\p{Script=Han}/u, "$&\u{E0100}"),
        })),
      }));
      expect(check({ ...table, pages }).rejectedRows).toEqual([]);
    });

    test("同じ品名と大きさで値の違う行は、どちらも落とすこと", () => {
      const [first] = table.rows;
      const checked = check({ ...table, rows: [...table.rows, { ...first, kcal: 999 }] });
      expect(checked.rejectedRows.map(({ name, reason }) => [name, reason])).toEqual([
        ["見本丼", "conflicting_values"],
        ["見本丼", "conflicting_values"],
      ]);
    });

    test("落ちた行が3割ちょうどなら残りを受け、3割を超えたら表ごと断ること", () => {
      const total = table.rows.length;
      const results = [Math.floor(total * 0.3), Math.floor(total * 0.3) + 1].map(
        (count) =>
          check({
            ...table,
            rows: mapRows(table.rows, (row, index) =>
              index < count ? { ...row, kcal: 9999 } : row,
            ),
          }).result,
      );
      expect(results).toEqual(["accepted", "rejected"]);
    });

    test("検算の合わない行が1割を超えたら、表ごと断ること", () => {
      const mismatched = createTableWithMismatchedEnergy(table, 5);
      expect(check(mismatched)).toMatchObject({
        result: "rejected",
        rejection: { reason: "energy_mismatch", mismatchedCount: 5 },
      });
    });

    test("検算の合わない行が1割までなら、その行も受けること（酒は合わないのが正しい）", () => {
      expect(check(createTableWithMismatchedEnergy(table, 2))).toMatchObject({
        result: "accepted",
        rejectedRows: [],
      });
    });

    test("日本時間の今日の1年前の日より古い表を断り、1年前の日なら何時でも受けること", () => {
      const checkedAt = ["2026-12-27T15:00:00Z", "2026-12-28T14:59:59Z"];
      const latestDates = ["2025年12月27日", "2025/12/28 更新（2019年4月1日 開始）"].map((text) =>
        checkedAt.map((time) => readOutdatedDate(table, text, time)),
      );
      expect(latestDates).toEqual([
        ["2025-12-27", "2025-12-27"],
        [undefined, undefined],
      ]);
    });

    test("今日より先の日付を数えず、先の日付しか無ければ日付の無い表と同じに受けること", () => {
      const texts = ["2026年12月29日 発売（2019年4月1日 現在）", "2026年12月29日 発売"];
      expect(texts.map((text) => readOutdatedDate(table, text, "2026-12-28T00:00:00Z"))).toEqual([
        "2019-04-01",
        undefined,
      ]);
    });

    test("今月とだけ書かれた日付を、先の日付と見ないこと", () => {
      const text = "2026年12月 現在（2019年4月1日 開始）";
      expect(readOutdatedDate(table, text, "2026-12-28T00:00:00Z")).toBeUndefined();
    });
  });

  describe("同じ品名で値の違う行が、欄に分かれてある表", () => {
    beforeEach(() => {
      const { rows, pages } = createSampleTable("all");
      const values = { kcal: 510, protein: 20.1, fat: 15.2, carbohydrate: 70.3, salt: 2.9 };
      const cells = [
        cell("【東の", 0, 38),
        cell("地方】", 0, 39),
        ...["見本丼", "", ...Object.values(values)].map((value, column) =>
          cell(String(value), column, 40),
        ),
      ];
      table = {
        rows: [...rows, { ...rows[0], ...values, section: "東の地方" }],
        pages: [...pages, { cells }],
      };
    });

    test("欄ごとに別の品として受けること", () => {
      expect(check(table).rejectedRows).toEqual([]);
    });

    test("元の表に書かれていない欄の行を落とすこと", () => {
      expect(
        checkEdited(table, table.rows.length - 1, (row) => ({ ...row, section: "西の地方" })),
      ).toEqual(["section_not_in_table"]);
    });

    test("欄を書き漏らすと、どちらも落とすこと", () => {
      expect(
        checkEdited(table, table.rows.length - 1, (row) => ({ ...row, section: null })),
      ).toEqual(["conflicting_values", "conflicting_values"]);
    });
  });

  describe("ほかの栄養の列もある表", () => {
    test("見出しが1行でも、行に分かれていても、部首の文字でも、同じ栄養の名前を受けること", () => {
      const headings = [
        ["食物繊維(g)"],
        ["(食物", "繊維)"],
        ["食", "物", "繊", "維"],
        ["\u2EDD物繊維"],
      ];
      expect(headings.map((lines) => listReasonsWithOther(lines, "食物 繊維"))).toEqual([
        [],
        [],
        [],
        [],
      ]);
    });

    test("元の表に書かれていない栄養の名前の行を落とすこと", () => {
      expect(listReasonsWithOther(["食物", "繊維"], "カルシウム")).toEqual([
        "nutrient_not_labeled",
      ]);
    });
  });

  describe("kcal と食塩だけの表", () => {
    beforeEach(() => {
      table = createSampleTable("energy");
    });

    test("正しく書き出した行をすべて受け、PFC を null にすること", () => {
      expect(check(table)).toMatchObject({
        result: "accepted",
        rejectedRows: [],
        items: expect.arrayContaining([
          {
            section: null,
            name: "見本丼",
            sizes: [expect.objectContaining({ kcal: 375, protein: null, salt: 1.6 })],
          },
        ]),
      });
    });

    test("名前、大きさ、値の入れ替わりを、どこで入れ替えても見つけること", () => {
      expect([
        ...listMissedSwaps(table, "name"),
        ...listMissedSwaps(table, "size"),
        ...listMissedNeighborValues(table),
      ]).toEqual([]);
    });

    test("食塩の数字を kcal に書いた行を、どこでも見つけること", () => {
      const missed = table.rows.filter(
        (_, index) =>
          checkEdited(table, index, (row) => ({ ...row, kcal: row.salt ?? 0, salt: null }))
            .length === 0,
      );
      expect(missed).toEqual([]);
    });

    test("2ページ目に見出しが無くても、前のページの kcal の列にあれば受けること", () => {
      expect(check(splitIntoTwoPages(table)).rejectedRows).toEqual([]);
    });

    test("2ページ目に見出しが無くても、前のページの kcal の列に無い数字を落とすこと", () => {
      const split = splitIntoTwoPages(table);
      const last = split.rows.length - 1;
      expect(
        checkEdited(split, last, (row) => ({ ...row, kcal: row.salt ?? 0, salt: null })),
      ).toEqual(["energy_not_labeled"]);
    });
  });

  describe("題に「カロリー」のある表", () => {
    test("熱量の列の数字を、2段の見出しでも縦書きの見出しでも受けること", () => {
      expect(listReasonsUnderTitle(titledRow)).toEqual(titledHeadings.map(() => []));
    });

    test("食塩の数字を kcal に書いた行を落とすこと", () => {
      expect(listReasonsUnderTitle({ ...titledRow, kcal: 2.5, salt: null })).toEqual(
        titledHeadings.map(() => ["energy_not_labeled"]),
      );
    });

    test("脂質の数字を kcal に書いた行を落とすこと", () => {
      expect(listReasonsUnderTitle({ ...titledRow, kcal: 9.4 })).toEqual(
        titledHeadings.map(() => ["energy_not_labeled"]),
      );
    });

    test("見出しが数字の真上から少しずれていても、題でなくその見出しで決めること", () => {
      const { pages, rows } = createTitledTable([["カロリー"], ["脂質"], ["食塩相当量"]]);
      const shifted = pages.map(({ cells }) => ({
        cells: cells.map((source) =>
          source.text === "9.4" ? { ...source, x: source.x - 25, width: 20 } : source,
        ),
      }));
      const reasons = [410, 9.4].map((kcal) =>
        check({ pages: shifted, rows: [{ ...rows[0], kcal }] }).rejectedRows.map(
          ({ reason }) => reason,
        ),
      );
      expect(reasons).toEqual([[], ["energy_not_labeled"]]);
    });

    test("見出しに kcal の無い kJ の列を、kcal の列と見ないこと", () => {
      const columns = [
        ["エネルギー", "(kJ)"],
        ["エネルギー(kJ)"],
        ["エネルギー(kcal/kJ)"],
        ["エネルギー", "kJ(kcal)"],
      ].map((energy) => createTitledTable([energy, ["脂質"], ["食塩"]]));
      expect(
        columns.map((titled) => check(titled).rejectedRows.map(({ reason }) => reason)),
      ).toEqual([["energy_not_labeled"], ["energy_not_labeled"], [], []]);
    });
  });

  describe("大きさが列の見出しにある表", () => {
    beforeEach(() => {
      table = {
        pages: [
          {
            cells: [
              ...["品名", "温", "冷"].map((text, column) => cell(text, column, 0)),
              ...["", "(kcal)", "(kcal)"].map((text, column) => cell(text, column, 1)),
              ...["見本そば", "410", "380"].map((text, column) => cell(text, column, 2)),
            ],
          },
        ],
        rows: [energyRow("見本そば", "温", 410), energyRow("見本そば", "冷", 380)],
      };
    });

    test("数字の真上の見出しの大きさを受けること", () => {
      expect(check(table)).toMatchObject({ result: "accepted", rejectedRows: [] });
    });

    test("題に「カロリー」があり、kcal の見出しの下に大きさが並ぶ表でも受けること", () => {
      const [first, second] = table.rows;
      const cells = [
        { ...cell("カロリー・栄養成分一覧", 0, -1), width: 400 },
        { ...cell("エネルギー(kcal)", 1, 0), width: 160 },
        cell("食塩相当量(g)", 3, 0),
        ...["温", "冷"].map((text, column) => cell(text, column + 1, 1)),
        ...["見本そば", "410", "380", "2.5"].map((text, column) => cell(text, column, 2)),
      ];
      expect(
        [first, second, { ...first, kcal: 2.5 }].map((row) =>
          row === undefined
            ? undefined
            : check({ pages: [{ cells }], rows: [row] }).rejectedRows.map(({ reason }) => reason),
        ),
      ).toEqual([[], [], ["size_not_on_line"]]);
    });

    test("隣の列の見出しの大きさを書いた行を落とすこと", () => {
      const swapped = check({
        ...table,
        rows: [energyRow("見本そば", "冷", 410), energyRow("見本そば", "温", 380)],
      });
      expect(swapped.rejectedRows.map(({ reason }) => reason)).toEqual([
        "size_not_on_line",
        "size_not_on_line",
      ]);
    });
  });
});

const now = new Date("2026-12-28T00:00:00Z");

const titledHeadings: [string[], string[], string[]][] = [
  [["カロリー"], ["脂質"], ["食塩相当量"]],
  [
    ["エネルギー", "(kcal)"],
    ["脂質", "(g)"],
    ["食塩相当量", "(g)"],
  ],
  [
    ["栄養成分", "熱量"],
    ["栄養成分", "脂質"],
    ["栄養成分", "食塩"],
  ],
  [
    ["カ", "ロ", "リ", "ー"],
    ["脂", "質"],
    ["食", "塩", "相", "当", "量"],
  ],
];

const createTitledTable = (headings: readonly string[][], row = titledRow): SampleTable => ({
  pages: [
    {
      cells: [
        { ...cell("カロリー・アレルギー一覧", 0, 0), width: 400 },
        ...headings.flatMap((texts, column) =>
          texts.map((text, index) => cell(text, column + 1, 6 - texts.length + index)),
        ),
        ...["見本そば", "410", "9.4", "2.5"].map((text, column) => cell(text, column, 6)),
      ],
    },
  ],
  rows: [row],
});

const listReasonsWithOther = (headingLines: readonly string[], nutrient: string): string[] => {
  const { rows, pages } = createSampleTable("all");
  const cells = [
    ...headingLines.flatMap((text, index) => [
      cell(text, 7, index - 1 - headingLines.length),
      cell("案内", 8, index - 1 - headingLines.length),
    ]),
    cell("8.25", 7, 0),
  ];
  return checkEdited(
    { rows, pages: pages.map((page) => ({ cells: [...page.cells, ...cells] })) },
    0,
    (row) => ({ ...row, others: [{ nutrient, amount: 8.25, unit: "g" }] }),
  );
};

const listReasonsUnderTitle = (row: MenuRow): string[][] =>
  titledHeadings.map((headings) =>
    check(createTitledTable(headings, row)).rejectedRows.map(({ reason }) => reason),
  );

const check = ({ rows, pages }: SampleTable) => checkMenuRows(rows, toSourceLines(pages), now);

const readOutdatedDate = (
  { rows, pages }: SampleTable,
  text: string,
  checkedAt: string,
): string | undefined => {
  const datedPages = [...pages, { cells: [cell(text, 0, 0)] }];
  const checked = checkMenuRows(rows, toSourceLines(datedPages), new Date(checkedAt));
  return checked.result === "rejected" && checked.rejection.reason === "outdated"
    ? checked.rejection.latestDate
    : undefined;
};

const checkEdited = (
  table: SampleTable,
  index: number,
  edit: (row: MenuRow) => MenuRow,
): string[] =>
  check({
    ...table,
    rows: mapRows(table.rows, (row, i) => (i === index ? edit(row) : row)),
  }).rejectedRows.map(({ reason }) => reason);

const mapRows = (
  [first, ...rest]: NonEmpty<MenuRow>,
  edit: (row: MenuRow, index: number) => MenuRow,
): NonEmpty<MenuRow> => [edit(first, 0), ...rest.map((row, index) => edit(row, index + 1))];

const listMissedSwaps = (table: SampleTable, field: "name" | "size"): string[] =>
  table.rows.flatMap((row, index) => {
    const next = table.rows[index + 1];
    const isSwappable =
      next !== undefined &&
      next[field] !== row[field] &&
      (field === "name" || next.name === row.name);
    if (!isSwappable) return [];
    const rows = mapRows(table.rows, (current, i) => {
      if (i === index) return { ...current, [field]: next[field] };
      return i === index + 1 ? { ...current, [field]: row[field] } : current;
    });
    return isFound({ ...table, rows }) ? [] : [`${row.name} ${row.size}`];
  });

const listMissedNeighborValues = (table: SampleTable): string[] =>
  table.rows.flatMap((row, index) => {
    const next = table.rows[index + 1];
    if (next === undefined) return [];
    const { section, name, size } = row;
    const rows = mapRows(table.rows, (current, i) =>
      i === index ? { ...next, section, name, size } : current,
    );
    return isFound({ ...table, rows }) ? [] : [`${name} ${size}`];
  });

const isFound = (table: SampleTable): boolean => check(table).rejectedRows.length > 0;

const isShiftFound = (table: SampleTable, start: number): boolean => {
  const shifted = mapRows(table.rows, (row, index) => {
    const next = table.rows[index + 1];
    const { section, name, size } = row;
    return index < start || next === undefined ? row : { ...next, section, name, size };
  });
  const checked = check({ ...table, rows: shifted });
  return checked.result === "rejected" || checked.rejectedRows.length > 0;
};

const createTableWithMismatchedEnergy = (table: SampleTable, count: number): SampleTable => {
  const targets = new Map(table.rows.slice(0, count).map(({ kcal }) => [String(kcal), kcal + 300]));
  return {
    rows: mapRows(table.rows, (row) => ({
      ...row,
      kcal: targets.get(String(row.kcal)) ?? row.kcal,
    })),
    pages: table.pages.map(({ cells }) => ({
      cells: cells.map((source) => ({
        ...source,
        text: String(targets.get(source.text) ?? source.text),
      })),
    })),
  };
};

const splitIntoTwoPages = (table: SampleTable): SampleTable => {
  const cells = table.pages.flatMap((page) => page.cells);
  return {
    ...table,
    pages: [
      { cells: cells.filter(isOnFirstPage) },
      { cells: cells.filter((source) => !isOnFirstPage(source)) },
    ],
  };
};

const isOnFirstPage = ({ y }: { y: number }) => y < 205;

const titledRow: MenuRow = {
  section: null,
  name: "見本そば",
  size: null,
  kcal: 410,
  protein: null,
  fat: null,
  carbohydrate: null,
  salt: 2.5,
  others: [],
};

const energyRow = (name: string, size: string | null, kcal: number): MenuRow => ({
  section: null,
  name,
  size,
  kcal,
  protein: null,
  fat: null,
  carbohydrate: null,
  salt: null,
  others: [],
});
