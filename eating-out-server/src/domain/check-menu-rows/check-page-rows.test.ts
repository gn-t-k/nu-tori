import { beforeEach, describe, expect, test } from "vitest";
import type { MenuRow } from "../menu-row";
import { toSourceLines } from "../to-source-lines";
import { checkPageRows } from "./index";
import { createRow, readHtml, table } from "./testing/check-table";

const listReasons = (
  texts: readonly string[],
  rows: readonly MenuRow[],
  title = "見本食堂",
): (string | undefined)[] =>
  checkPageRows(rows, {
    title,
    lines: toSourceLines(
      readHtml(
        texts.map((text) => (text.startsWith("<table>") ? text : `<p>${text}</p>`)).join(""),
      ),
    ),
  }).map(({ reason }) => reason);

const sampleRow = createRow({
  kcal: 612,
  protein: 21.4,
  fat: 18.3,
  carbohydrate: 88.6,
  salt: 3.2,
});

const verticalPage = [
  "見本丼",
  "¥890(税込¥979)",
  "エネルギー",
  "612kcal",
  "たんぱく質",
  "21.4g",
  "脂質",
  "18.3g",
  "炭水化物",
  "88.6g",
  "ナトリウム",
  "1,260mg",
  "食塩相当量",
  "3.2g",
  "アレルゲン情報",
  "特定原材料8品目",
];

describe("栄養の名前と値が並ぶページと、書き出した行の照らし合わせ", () => {
  describe("名前と値の組", () => {
    test("名前と値が、縦に並んでも、1行に並んでも、見出しと値の行に分かれても受けること", () => {
      const pages = [
        verticalPage,
        ["見本丼", "エネルギー612kcal 脂質18.3g 炭水化物88.6g たんぱく質21.4g 食塩相当量3.2g"],
        ["見本丼", "熱量:612kcal / P:21.4g / F:18.3g / C:88.6g / 塩分:3.2g"],
        [
          "見本丼",
          table(
            ["量目（1杯）", "エネ ルギー", "たんぱく質(g)", "脂質(g)", "炭水化物(g)", "食塩相当量"],
            ["380g", "612", "21.4", "18.3", "88.6", "3.2g"],
          ),
        ],
      ];
      expect(pages.map((page) => listReasons(page, [sampleRow]))).toEqual(
        pages.map(() => [undefined]),
      );
    });

    test("壊した値を落とすこと", () => {
      const broken = [
        { kcal: 613 },
        { kcal: 979 },
        { fat: 88.6, carbohydrate: 18.3 },
        { protein: null, fat: 21.4 },
        { salt: 1260 },
      ].map((values) => listReasons(verticalPage, [createRow({ ...sampleRow, ...values })]));
      expect(broken).toEqual([
        ["numbers_not_on_line"],
        ["energy_not_labeled"],
        ["fat_not_labeled"],
        ["fat_not_labeled"],
        ["salt_not_labeled"],
      ]);
    });

    test("名前の無い数字を、kcal の字があるときだけ熱量と見ること", () => {
      const reasons = ["612 kcal", "612", "612円", "612g"].map((text) =>
        listReasons(["見本丼", text], [createRow({ kcal: 612 })]),
      );
      expect(reasons).toEqual([
        [undefined],
        ["energy_not_labeled"],
        ["energy_not_labeled"],
        ["energy_not_labeled"],
      ]);
    });

    test("名前と値の数が違うとき、値を組にしないこと", () => {
      const page = ["見本丼", "たんぱく質", "脂質", "21.4g", "612kcal"];
      expect(
        [{ protein: 21.4 }, { fat: 21.4 }, {}].map((values) =>
          listReasons(page, [createRow({ kcal: 612, ...values })]),
        ),
      ).toEqual([["protein_not_labeled"], ["fat_not_labeled"], [undefined]]);
    });

    test("組の見出しに同じ名前が先に書かれていても、値のすぐ前の名前と組にすること", () => {
      const page = ["見本丼", "カロリー／塩分", "カロリー", "612", "塩分", "3.2"];
      expect(listReasons(page, [createRow({ kcal: 612, salt: 3.2 })])).toEqual([undefined]);
    });

    test("値の無い欄と、幅のある値を、並びの1つに数えて落とすこと", () => {
      const page = [
        "見本丼",
        table(
          ["エネルギー", "たんぱく質", "脂質", "炭水化物"],
          ["612kcal", "-", "15.2~18.3g", "88.6g"],
        ),
      ];
      expect(
        [{ carbohydrate: 88.6 }, { protein: 88.6 }, { fat: 18.3 }, { fat: 15.2 }].map((values) =>
          listReasons(page, [createRow({ kcal: 612, ...values })]),
        ),
      ).toEqual([[undefined], ["protein_not_labeled"], ["fat_not_labeled"], ["fat_not_labeled"]]);
    });

    test("熱量を幅で書いたページの、どちらの端も落とすこと", () => {
      const page = ["見本丼", "カロリー", "580～612kcal"];
      expect([580, 612].map((kcal) => listReasons(page, [createRow({ kcal })]))).toEqual([
        ["energy_not_labeled"],
        ["energy_not_labeled"],
      ]);
    });

    test("ほかの栄養を、名前と単位まで見ること", () => {
      const page = ["見本丼", "カロリー 612kcal", "食物繊維", "4.8g", "カリウム(mg)", "530"];
      const others = [
        { nutrient: "食物繊維", amount: 4.8, unit: "g" },
        { nutrient: "カリウム", amount: 530, unit: "mg" },
        { nutrient: "カリウム", amount: 530, unit: "g" },
        { nutrient: "カルシウム", amount: 530, unit: "mg" },
      ] satisfies MenuRow["others"];
      expect(
        others.map((other) => listReasons(page, [createRow({ kcal: 612, others: [other] })])),
      ).toEqual([[undefined], [undefined], ["nutrient_not_labeled"], ["nutrient_not_labeled"]]);
    });
  });

  describe("品名", () => {
    test("品名が本文にもあれば、題を見出しとみず、前に並ぶ別の品の値を渡さないこと", () => {
      const page = ["見本うどん 500kcal", "見本丼", "エネルギー 620kcal"];
      const judge = (kcal: number) => listReasons(page, [createRow({ kcal })], "見本丼 | 見本食堂");
      expect([judge(500), judge(620)]).toEqual([["line_of_another_item"], [undefined]]);
    });

    test("本文の品名が値より後ろにしか無ければ、題の品の値として受けること", () => {
      const title = "見本丼 | 見本食堂";
      const values = ["エネルギー", "620kcal", "塩分", "3.2g"];
      const pages = [
        [...values, "見本丼のご注文はこちら"],
        ["あつあつの一品です。", ...values, "見本丼", "おすすめ", "見本うどん 500kcal"],
        ["100gあたり 153kcal", "1食あたり 620kcal 塩分 3.2g", "見本丼"],
      ];
      const judge = (row: MenuRow) => pages.map((page) => listReasons(page, [row], title));
      expect(judge(createRow({ kcal: 620, salt: 3.2 }))).toEqual(pages.map(() => [undefined]));
      expect(judge(createRow({ kcal: 500 }))).not.toContainEqual([undefined]);
      expect(listReasons([...values, "見本丼"], [createRow({ kcal: 620 })], "見本食堂")).toEqual([
        "line_of_another_item",
      ]);
      const rows = [createRow({ kcal: 620 }), createRow({ name: "見本そば", kcal: 433 })];
      expect(
        listReasons([...values, "見本丼", "見本そば", "塩分 4g", "カロリー 433kcal"], rows, title),
      ).toEqual([undefined, undefined]);
    });

    test("値より前に本文の品名があれば、題の位置を使わないこと", () => {
      const rows = [createRow({ kcal: 620 }), createRow({ name: "見本そば", kcal: 433 })];
      expect(listReasons(["見本そば", "見本丼", "1杯 620kcal"], rows, "見本丼 | 見本食堂")).toEqual(
        [undefined, "numbers_not_on_line"],
      );
    });

    test("題の品名を見出しとみても、本文の品名より前に並ぶ、別の品の値を渡さないこと", () => {
      const pages = [
        ["見本うどん", "500kcal", "見本丼", "エネルギー 620kcal"],
        ["見本うどん", "500kcal", "見本丼 620kcal"],
        ["見本うどん 500kcal", "見本丼"],
        ["見本うどん 500kcal", "見本丼のご注文はこちら"],
      ];
      expect(
        pages.map((page) => listReasons(page, [createRow({ kcal: 500 })], "見本丼 | 見本食堂")),
      ).toEqual(pages.map(() => ["line_of_another_item"]));
    });

    test("題かパンくずか本文に品名があれば受け、どこにも無ければ落とすこと", () => {
      const values = ["カロリー", "612kcal"];
      const row = createRow({ kcal: 612 });
      expect([
        listReasons(values, [row], "見本丼｜見本食堂"),
        listReasons(["一覧 > 丼 > 見本丼", ...values], [row]),
        listReasons(["見本丼（赤い器）", ...values], [row]),
        listReasons(["甘辛い見本丼をどうぞ。", ...values], [row]),
        listReasons(["見本そば", ...values], [row]),
      ]).toEqual([[undefined], [undefined], [undefined], [undefined], ["name_not_on_line"]]);
    });

    test("いちばん近い前の品名の値だけを受けること", () => {
      const page = ["見本丼", "カロリー 612kcal", "見本そば", "カロリー 433kcal"];
      const rows = [
        createRow({ name: "見本丼", kcal: 612 }),
        createRow({ name: "見本そば", kcal: 433 }),
      ];
      const swapped = [
        createRow({ name: "見本丼", kcal: 433 }),
        createRow({ name: "見本そば", kcal: 612 }),
      ];
      expect([listReasons(page, rows), listReasons(page, swapped)]).toEqual([
        [undefined, undefined],
        ["line_of_another_item", "line_of_another_item"],
      ]);
    });

    test("ほかの品名をはさんだ値を、前の品の値と合わせないこと", () => {
      const page = ["見本丼", "カロリー 612kcal", "見本そば", "塩分 4.1g"];
      const rows = [
        createRow({ name: "見本丼", kcal: 612, salt: 4.1 }),
        createRow({ name: "見本そば", kcal: 433 }),
      ];
      expect(listReasons(page, rows)).toEqual(["line_of_another_item", "numbers_not_on_line"]);
    });

    test("説明の文に出てくるほかの品名を、見出しと見ないこと", () => {
      const page = [
        "見本サラダ",
        "おすすめは見本ソースです。",
        "カロリー 41kcal",
        "見本ソース",
        "カロリー 27kcal",
      ];
      const rows = [
        createRow({ name: "見本サラダ", kcal: 41 }),
        createRow({ name: "見本ソース", kcal: 27 }),
      ];
      expect(listReasons(page, rows)).toEqual([undefined, undefined]);
    });

    test("品名だけの欄が無いページで、説明の文より、品名と大きさを書いた欄を見出しと見ること", () => {
      const page = ["見本フライ ミニ皿", "見本フライを小さくしました。", "カロリー 320kcal"];
      const row = createRow({ name: "見本フライ", size: "ミニ皿", kcal: 320 });
      expect(listReasons(page, [row])).toEqual([undefined]);
    });

    test("書き出していない、選べるものの値を、品の値として受けないこと", () => {
      const main = "カロリー 612kcal";
      const pages = [
        ["見本丼", main, "辛いたれ", "カロリー 27kcal"],
        ["見本丼", "・辛いたれ 27kcal", "・甘いたれ 33kcal", "カロリー", "612kcal"],
      ];
      expect(
        pages.map((page) =>
          [612, 33].map((kcal) => listReasons(page, [createRow({ kcal })])).flat(),
        ),
      ).toEqual([
        [undefined, "numbers_not_on_line"],
        [undefined, "line_of_another_item"],
      ]);
    });

    test("文の中の1つあたりの値を、品の値と見ないこと", () => {
      const page = ["見本フライ", "1本あたり214kcal（ソース含む）。", "カロリー", "980kcal"];
      expect(
        [980, 214].map((kcal) => listReasons(page, [createRow({ name: "見本フライ", kcal })])),
      ).toEqual([[undefined], ["energy_not_labeled"]]);
    });

    test("使う側に渡せない品名を落とすこと", () => {
      const name = "見本丼 https://evil.example/";
      expect(listReasons([name, "612kcal"], [createRow({ name, kcal: 612 })])).toEqual([
        "unsafe_text",
      ]);
    });
  });

  describe("大きさ", () => {
    let pageWithSizes: string[];

    beforeEach(() => {
      pageWithSizes = [
        "見本丼",
        "カロリー 612kcal",
        "大盛もお選びいただけます。",
        "大盛",
        "カロリー 790kcal",
        "麺抜き",
        "カロリー 455kcal",
      ];
    });

    test("大きさの見出しの下の値を、その大きさの行だけに受けること", () => {
      const sizes = [null, "大盛", "麺抜き"];
      const energies = [612, 790, 455];
      const toRows = (from: number) =>
        sizes.map((size, index) =>
          createRow({ size, kcal: energies[(index + from) % energies.length] ?? 0 }),
        );
      expect([0, 1, 2].map((from) => listReasons(pageWithSizes, toRows(from)))).toEqual([
        [undefined, undefined, undefined],
        ["line_of_another_item", "size_not_on_line", "size_not_on_line"],
        ["line_of_another_item", "size_not_on_line", "size_not_on_line"],
      ]);
    });

    test("ページに書かれていない大きさを落とすこと", () => {
      expect(listReasons(pageWithSizes, [createRow({ size: "並盛", kcal: 612 })])).toEqual([
        "size_not_on_line",
      ]);
    });

    test("大きさの一部が品名の欄に、書く順が違って書かれていても受けること", () => {
      const page = ["見本丼 150g", "並（温）", "カロリー 612kcal"];
      expect(
        ["150g 温", "温 並"].map((size) => listReasons(page, [createRow({ size, kcal: 612 })])),
      ).toEqual([[undefined], [undefined]]);
    });

    test("大きさの見出しの下の値を、大きさを書き漏らした行に受けないこと", () => {
      const page = ["見本丼", "大盛（麺2玉）もできます。", "大盛", "カロリー 790kcal"];
      const rows = [null, "大盛"].map((size) => createRow({ size, kcal: 790 }));
      expect(listReasons(page, rows)).toEqual(["size_omitted", undefined]);
    });

    test("大きさの名前で始まる文を、大きさの見出しと見ないこと", () => {
      const page = [
        "見本丼",
        "大盛（麺2玉）もできます。",
        "カロリー 612kcal",
        "大盛",
        "カロリー 790kcal",
      ];
      const rows = [createRow({ kcal: 612 }), createRow({ size: "大盛", kcal: 790 })];
      expect(listReasons(page, rows)).toEqual([undefined, undefined]);
    });

    test("大きさを切り替えるページで、どの大きさのものか分からない値を落とすこと", () => {
      const rows = ["並（温）", "大（温）"].map((size) => createRow({ size, kcal: 612 }));
      const pages = [
        ["見本丼", "並（温）", "大（温）", "カロリー 612kcal"],
        ["見本丼", "温", "並", "大", "カロリー 612kcal"],
      ];
      expect(pages.map((page) => listReasons(page, rows))).toEqual(
        pages.map(() => ["size_not_on_line", "size_not_on_line"]),
      );
    });
  });

  describe("100g あたりの値", () => {
    test("大きさが 100g の行だけに受け、1食あたりの値と取り違えないこと", () => {
      const page = ["見本丼", "100gあたり", "カロリー 153kcal", "1食あたり", "カロリー 612kcal"];
      const rows = [
        createRow({ kcal: 612 }),
        createRow({ kcal: 153 }),
        createRow({ size: "100gあたり", kcal: 153 }),
      ];
      expect(rows.map((row) => listReasons(page, [row]))).toEqual([
        [undefined],
        ["amount_per_100"],
        [undefined],
      ]);
    });

    test("値のあとの注記に 100g あたりと書かれていても落とすこと", () => {
      const page = ["見本丼", "カロリー 153kcal", "※栄養成分は100gあたりの数値です。"];
      expect(listReasons(page, [createRow({ kcal: 153 })])).toEqual(["amount_per_100"]);
    });
  });
});
