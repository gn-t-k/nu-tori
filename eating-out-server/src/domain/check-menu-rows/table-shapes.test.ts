import { describe, expect, test } from "vitest";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourcePage } from "../source-page";
import { checkTable, createRow, lineOf, listReasons, table } from "./testing/check-table";
import { cell } from "./testing/create-sample-table";

describe("店の表の形ごとの、照らし合わせ", () => {
  describe("品が左右2段に並ぶ表", () => {
    test("左右の品を、自分の段の値で受けること", () => {
      expect(listReasons(twoUpHtml, twoUpRows)).toEqual([]);
    });

    test("隣の段の値を書いた行を、左右どちらでも落とすこと", () => {
      expect(listReasons(twoUpHtml, swapNames(twoUpRows))).toEqual([
        "line_of_another_item",
        "line_of_another_item",
      ]);
    });

    test("左の品に値が無いとき、右の品の値を左の品の値にしないこと", () => {
      expect(listReasons(blankLeftHtml, blankLeftRows)).toEqual([]);
      expect(listReasons(blankLeftHtml, [...blankLeftRows, createRow({ kcal: 380 })])).toEqual([
        "line_of_another_item",
      ]);
    });

    test("同じ品名が左右の段に別の大きさで並んでも、値のある段で受けること", () => {
      const html = table(
        ["品名", "大きさ", "熱量", "品名", "大きさ", "熱量"],
        ["見本丼", "並盛", "650", "見本丼", "大盛", "820"],
      );
      expect(
        listReasons(html, [
          createRow({ size: "並盛", kcal: 650 }),
          createRow({ size: "大盛", kcal: 820 }),
        ]),
      ).toEqual([]);
    });

    test("品名が大きさの行の中央にある PDF で、自分の段の値だけを受けること", () => {
      const [first, ...rest] = centeredTwoUpRows;
      expect(listReasons(centeredTwoUpPages, [first, ...rest])).toEqual([]);
      expect(
        listReasons(centeredTwoUpPages, [{ ...first, kcal: 710, salt: 3.1 }, ...rest]),
      ).toEqual(["line_of_another_item"]);
    });

    test("片方の段だけに大きさがあっても、もう片方の品を落とさないこと", () => {
      const html = table(
        ["品名", "大きさ", "熱量(kcal)", "品名", "大きさ", "熱量(kcal)"],
        ["見本そば", "", "410", "見本丼", "大盛", "820"],
      );
      expect(
        listReasons(html, [
          createRow({ name: "見本そば", kcal: 410 }),
          createRow({ name: "見本丼", size: "大盛", kcal: 820 }),
        ]),
      ).toEqual([]);
    });

    test("見出しが無く、値に kcal と書かれた表でも、自分の段の値だけを受けること", () => {
      const html = table(["チーズ見本丼", "650kcal", "見本丼", "520kcal"]);
      const rows: [MenuRow, MenuRow] = [
        createRow({ name: "チーズ見本丼", kcal: 650 }),
        createRow({ kcal: 520 }),
      ];
      expect(listReasons(html, rows)).toEqual([]);
      expect(listReasons(html, swapNames(rows))).toEqual([
        "line_of_another_item",
        "line_of_another_item",
      ]);
    });

    test("kcal の列が品名の左にある表で、正しい行を受け、書き漏らしを数えること", () => {
      const html = table(
        ["熱量", "品名", "食塩"],
        ["650", "見本丼", "2.5"],
        ["410", "見本そば", "3"],
      );
      expect(checkTable(html, [createRow({ kcal: 650, salt: 2.5 })])).toMatchObject({
        rejectedRows: [],
        unreadRows: { count: 1 },
      });
    });

    test("セットの中身の列にほかの品名があっても、セットの行を落とさないこと", () => {
      const html = table(
        ["品名", "中身", "熱量(kcal)"],
        ["見本丼", "", "650"],
        ["昼のセット", "見本丼", "900"],
      );
      expect(
        listReasons(html, [
          createRow({ name: "見本丼", kcal: 650 }),
          createRow({ name: "昼のセット", kcal: 900 }),
        ]),
      ).toEqual([]);
    });
  });

  describe("PFC と食塩の列の見出し", () => {
    test("店の書き方の揺れがあっても、正しい行を受けること", () => {
      const headings = [
        ["エネルギー(kcal)", "たんぱく質(g)", "脂質(g)", "炭水化物(g)", "食塩相当量(g)"],
        ["熱量", "タンパク質", "脂　質", "炭水<br>化物", "塩分<br>相当量<br>(g)"],
        ["カロリー", "蛋白質", "脂肪", "炭水化物(糖質+食物繊維)", "塩分"],
        ["エネルギー", "ﾀﾝﾊﾟｸ質", "脂質", "炭水化物 Carbohydrate", "食塩相当量 Sodium"],
        ["kcal", "Protein", "Total fat", "Carbohydrate", "Salt"],
        ["kcal", "Ｐ", "Ｆ", "Ｃ", "塩"],
        ["熱量", "P<br>(g)", "F（ｇ）", "C g", "塩(g)"],
      ];
      expect(
        headings.map((texts) =>
          listReasons(table(["品名", ...texts], ["見本丼", "650", "20.1", "15.2", "88.3", "2.5"]), [
            fullRow,
          ]),
        ),
      ).toEqual(headings.map(() => []));
    });

    test("P・F・C・塩だけの見出しでも、別の列の値を書いた行を落とし、Na を食塩と読まないこと", () => {
      const html = table(
        ["品名", "熱量", "P", "F", "飽和", "C", "Na", "塩"],
        ["見本丼", "650", "20.1", "15.2", "4.1", "88.3", "984", "2.5"],
      );
      expect(listReasons(html, [fullRow])).toEqual([]);
      expect(listReasons(html, [{ ...fullRow, protein: 15.2, fat: 4.1 }])).toEqual([
        "protein_not_labeled",
      ]);
      expect(listReasons(html, [{ ...fullRow, salt: 984 }])).toEqual(["salt_not_labeled"]);
    });

    test("C で始まるだけの見出しを、炭水化物と読まないこと", () => {
      const html = table(
        ["品名", "熱量", "P", "F", "Cセット", "塩"],
        ["見本丼", "650", "20.1", "15.2", "88.3", "2.5"],
      );
      expect(listReasons(html, [fullRow])).toEqual(["carbohydrate_not_labeled"]);
    });

    test("味の見出しの「塩」を、食塩の列と読まないこと", () => {
      const html = `<table><tr><th rowspan=2>品名<th colspan=2>熱量(kcal)</tr>
        <tr><th>たれ<th>塩</tr><tr><td>見本焼き<td>231<td>210</tr></table>`;
      const rows: NonEmpty<MenuRow> = [
        createRow({ name: "見本焼き", size: "たれ", kcal: 231 }),
        createRow({ name: "見本焼き", size: "塩", kcal: 210 }),
      ];
      expect(listReasons(html, rows)).toEqual([]);
    });

    test("別の栄養の列の値を書いた行を落とし、どの栄養が違ったかを理由に出すこと", () => {
      const edits: Partial<MenuRow>[] = [
        { protein: 15.2, fat: 4.1 },
        { fat: 4.1 },
        { carbohydrate: 80.2 },
        { salt: 984 },
      ];
      expect(edits.map((edit) => listReasons(wideHtml, [{ ...fullRow, ...edit }]))).toEqual([
        ["protein_not_labeled"],
        ["fat_not_labeled"],
        ["carbohydrate_not_labeled"],
        ["salt_not_labeled"],
      ]);
      expect(listReasons(wideHtml, [fullRow])).toEqual([]);
    });

    test("見出しが2段でも、親の見出しでなく、自分の列の見出しで決めること", () => {
      const html = `<table>
        <tr><th rowspan=2>品名<th rowspan=2>熱量<th rowspan=2>たんぱく質<th rowspan=2>脂質<th colspan=2>炭水化物<th rowspan=2>食塩相当量</tr>
        <tr><th>計<th>糖質</tr>
        <tr><td>見本丼<td>650<td>20.1<td>15.2<td>88.3<td>80.2<td>2.5</tr></table>`;
      expect(listReasons(html, [fullRow])).toEqual([]);
      expect(listReasons(html, [{ ...fullRow, carbohydrate: 80.2 }])).toEqual([
        "carbohydrate_not_labeled",
      ]);
    });

    test("見出しの無い2ページ目の値も、前のページの列の位置で決めること", () => {
      const heading = [
        "品名",
        "熱量",
        "たんぱく質",
        "脂質",
        "炭水化物",
        "ナトリウム",
        "食塩相当量",
      ];
      const first = ["見本丼", "650", "20.1", "15.2", "88.3", "984", "2.5"];
      const second = ["見本そば", "410", "15.3", "9.4", "66.1", "1181", "3"];
      const pages = [
        { cells: [...lineOf(heading, 0), ...lineOf(first, 1)] },
        { cells: lineOf(second, 0) },
      ];
      const next = createRow({
        name: "見本そば",
        kcal: 410,
        protein: 15.3,
        fat: 9.4,
        carbohydrate: 66.1,
        salt: 3,
      });
      expect(listReasons(pages, [fullRow, next])).toEqual([]);
      expect(listReasons(pages, [fullRow, { ...next, salt: 1181 }])).toEqual(["salt_not_labeled"]);
    });

    test("1ページに列の並びが違う表が重なっていても、すぐ上の見出しで決めること", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "熱量", "食塩"], 0),
            ...lineOf(["見本丼", "650", "2.5"], 1),
            ...lineOf(["品名", "食塩", "熱量"], 3),
            ...lineOf(["見本そば", "3", "410"], 4),
          ],
        },
      ];
      const first = createRow({ kcal: 650, salt: 2.5 });
      expect(
        [410, 3].map((kcal) => listReasons(pages, [first, createRow({ name: "見本そば", kcal })])),
      ).toEqual([[], ["energy_not_labeled"]]);
    });

    test("見出しに栄養の名前がどこにも無ければ、kcal と同じように落とすこと", () => {
      const html = table(
        ["品名", "熱量", "①", "②", "③", "④"],
        ["見本丼", "650", "20.1", "15.2", "88.3", "2.5"],
      );
      expect(listReasons(html, [fullRow])).toEqual(["protein_not_labeled"]);
    });

    test("値のすぐ前に栄養の名前が書かれた文を、その名前で決めること", () => {
      const html =
        "<p>見本丼 エネルギー650kcal、たんぱく質20.1g、脂質15.2g、炭水化物88.3g（糖質80.2g）、食塩相当量2.5g</p>";
      expect(listReasons(html, [fullRow])).toEqual([]);
      expect(listReasons(html, [{ ...fullRow, carbohydrate: 80.2 }])).toEqual([
        "carbohydrate_not_labeled",
      ]);
    });

    test("P・F・C と略した文を、値のすぐ前の文字で決めること", () => {
      const texts = [
        "見本丼 650kcal P:20.1g F:15.2g (飽和4.1g) C:88.3g 塩:2.5g",
        "見本丼 650kcal(P20.1g/F15.2g/飽和4.1g/C88.3g/塩2.5g)",
        "見本丼 650kcal P20.1gF15.2g/飽和4.1g/C88.3g塩2.5g",
      ];
      expect(texts.map((text) => listReasons(`<p>${text}</p>`, [fullRow]))).toEqual([[], [], []]);
      expect(
        texts.map((text) => listReasons(`<p>${text}</p>`, [{ ...fullRow, fat: 4.1 }])),
      ).toEqual([["fat_not_labeled"], ["fat_not_labeled"], ["fat_not_labeled"]]);
    });

    test("「500kcal以下」のような帯を、列の見出しと読まないこと", () => {
      const row = createRow({
        name: "見本そば",
        kcal: 410,
        protein: 15.3,
        fat: 9.4,
        carbohydrate: 66.1,
      });
      const bands = ["500kcal以下の品", "カロリー500 kcal以下の品"];
      expect(bands.map((band) => listReasons(putUnderBand(band), [{ ...row, salt: 3 }]))).toEqual([
        [],
        [],
      ]);
      const html = putUnderBand("500kcal以下の品").replace("15.3<td>9.4<td>66.1", "<td><td>");
      expect(listReasons(html, [createRow({ name: "見本そば", kcal: 3 })])).toEqual([
        "energy_not_labeled",
      ]);
    });

    test("ほかの栄養の名前と単位を、値の列の見出しと照らすこと", () => {
      const others = [
        { nutrient: "糖質", amount: 80.2, unit: "g" },
        { nutrient: "ナトリウム", amount: 984, unit: "mg" },
        { nutrient: "ナトリウム", amount: 80.2, unit: "mg" },
        { nutrient: "ナトリウム", amount: 984, unit: "g" },
      ] satisfies MenuRow["others"];
      expect(
        others.map((other) => listReasons(wideHtml, [{ ...fullRow, others: [other] }])),
      ).toEqual([[], [], ["nutrient_not_labeled"], ["unit_different"]]);
    });

    test("ほかの栄養の名前と同じ見出しの列があれば、その名前を含むだけの列の値を落とすこと", () => {
      const values = ["見本丼", "650", "9.8", "4.1"];
      const html = table(["品名", "熱量", "脂肪酸(g)", "飽和脂肪酸(g)"], values);
      const rows = [9.8, 4.1].map((amount) =>
        createRow({ kcal: 650, others: inGrams("脂肪酸", amount) }),
      );
      expect(rows.map((row) => listReasons(html, [row]))).toEqual([[], ["nutrient_not_labeled"]]);
      const including = table(["品名", "熱量", "脂肪酸の量(g)", "飽和(g)"], values);
      expect(rows.map((row) => listReasons(including, [row]))).toEqual([
        [],
        ["nutrient_not_labeled"],
      ]);
    });

    test("見出しに単位が無ければ、単位を照らさずに受けること", () => {
      const html = table(["品名", "熱量", "ナトリウム"], ["見本丼", "650", "984"]);
      const others: MenuRow["others"] = [{ nutrient: "ナトリウム", amount: 984, unit: "mg" }];
      expect(listReasons(html, [createRow({ kcal: 650, others })])).toEqual([]);
    });
  });

  describe("書き出していない行のある表", () => {
    test("kcal の列に数字があるのに使っていない行を、数と例で出し、1割までは受けること", () => {
      const checked = checkTable(longHtml(), createLongRows(2, 18));
      expect(checked).toMatchObject({
        result: "accepted",
        unreadRows: { count: 2, examples: ["見本の品0 500", "見本の品1 501"] },
      });
    });

    test("使っていない行が1割を超えたら、表を断り、例は10行までにすること", () => {
      const checked = checkTable(longHtml(), createLongRows(0, 8));
      expect(checked).toMatchObject({
        result: "rejected",
        rejection: { reason: "too_many_unread_rows", unreadCount: 12, rowCount: 20 },
      });
      expect(checked.unreadRows?.examples).toHaveLength(10);
    });

    test("使っていない行が1割を超えても、1行だけなら受けること", () => {
      const html = table(["品名", "熱量"], ["見本丼", "650"], ["見本そば", "410"]);
      expect(checkTable(html, [createRow({ kcal: 650 })])).toMatchObject({
        result: "accepted",
        unreadRows: { count: 1, examples: ["見本そば 410"] },
      });
    });

    test("左右2段の表で、右の段をすべて書き漏らしたら断ること", () => {
      const [first] = blankLeftRows;
      expect(checkTable(blankLeftHtml, [first])).toMatchObject({
        rejection: { reason: "too_many_unread_rows", unreadCount: 2, rowCount: 3 },
      });
    });

    test("PDF の、見出しの無い2ページ目をすべて書き漏らしたら断ること", () => {
      const pages = [
        { cells: [...lineOf(["品名", "熱量"], 0), ...lineOf(["見本丼", "650"], 1)] },
        { cells: [...lineOf(["見本そば", "410"], 0), ...lineOf(["見本うどん", "380"], 1)] },
      ];
      expect(checkTable(pages, [createRow({ kcal: 650 })])).toMatchObject({
        rejection: { reason: "too_many_unread_rows", unreadCount: 2 },
      });
    });

    test("品でない行（合計、目安、値段の表、増減、ページの番号）を数えないこと", () => {
      const notItems =
        "<tr><td>合計<td>1300</tr><tr><td>1日の目安<td>2000</tr><tr><td>小盛に変えたとき<td>-120</tr>";
      const html = `${longHtml(notItems)}<table><tr><th>品名<th>価格</tr><tr><td>見本丼<td>700</tr></table>`;
      expect(checkTable(html, longRows).unreadRows).toEqual({ count: 0, examples: [] });
      const pages = [{ cells: [...lineOf(["品名", "熱量"], 0), ...lineOf(["見本丼", "650"], 1)] }];
      const numbered = pages.map(({ cells }) => ({ cells: [...cells, cell("1", 1, 9)] }));
      expect(checkTable(numbered, [createRow({ kcal: 650 })]).unreadRows).toEqual({
        count: 0,
        examples: [],
      });
    });

    describe("1つの品の行に、kcal の値が2つ以上ある表", () => {
      test("片方だけを大きさ無しで書いた行を落とし、その行を書き漏らしに数えること", () => {
        expect(
          hotAndColdTables.map((html) =>
            checkTable(html, [createRow({ kcal: 650 }), createRow({ name: "見本汁", kcal: 90 })]),
          ),
        ).toEqual(
          hotAndColdTables.map(() =>
            expect.objectContaining({
              rejectedRows: [{ name: "見本丼", size: null, reason: "size_omitted" }],
              unreadLines: [{ text: expect.stringContaining("640"), isPartlyRead: true }],
            }),
          ),
        );
      });

      test("左右2段の表で、隣の段の品を落とさないこと", () => {
        const heading = ["品名", "温(kcal)", "冷(kcal)"];
        const html = table([...heading, ...heading], ["見本丼", "650", "640", "見本汁", "90", ""]);
        expect(
          checkTable(html, [createRow({ kcal: 650 }), createRow({ name: "見本汁", kcal: 90 })]),
        ).toMatchObject({ rejectedRows: [{ name: "見本丼", reason: "size_omitted" }] });
      });

      test("片方だけを書いた行が1割を超えるか、受けた行が残らなければ、表を断ること", () => {
        const html = table(
          ["品名", "温(kcal)", "冷(kcal)"],
          ...longRows.map(({ name, kcal }) => [name, String(kcal), String(kcal - 100)]),
        );
        expect(checkTable(html, longRows)).toMatchObject({
          rejection: { reason: "too_many_partly_read_rows", partlyReadCount: 20, rowCount: 20 },
        });
        const one = table(["品名", "温(kcal)", "冷(kcal)"], ["見本丼", "650", "640"]);
        expect(checkTable(one, [createRow({ kcal: 650 })])).toMatchObject({
          rejection: { reason: "too_many_partly_read_rows", partlyReadCount: 1, rowCount: 1 },
        });
      });

      test("大きさを書いた行は受け、残りの値だけを書き漏らしに数えること", () => {
        const [html = ""] = hotAndColdTables;
        const hot = createRow({ size: "温", kcal: 650 });
        expect(checkTable(html, [hot])).toMatchObject({
          rejectedRows: [],
          unreadRows: { count: 2 },
        });
        expect(checkTable(html, [hot, createRow({ size: "冷", kcal: 640 })])).toMatchObject({
          rejectedRows: [],
          unreadRows: { count: 1 },
        });
      });

      test("値段、重さ、割合、100gあたりのような別の列の数字を、kcal の書き漏らしに数えないこと", () => {
        const tables = [
          table(["品名", "熱量(kcal)", "価格(円)"], ["見本丼", "650", "700"]),
          table(["カロリーと価格の表"], ["品名", "kcal", "価格"], ["見本丼", "650", "700"]),
          "<table><tr><th colspan=3>カロリーの表</tr><tr><td>品名<td>値<td>価格</tr><tr><td>見本丼<td>650<td>700</tr></table>",
          "<table><tr><th colspan=3>カロリーの表</tr><tr><td>品名<td>値<td>重量</tr><tr><td>見本丼<td>650<td>380</tr></table>",
          "<table><tr><th>品名<th colspan=2>熱量 食塩</tr><tr><td>見本丼<td>650<td>2</tr></table>",
          table(["品名", "熱量(kcal)", "熱量の割合(%)"], ["見本丼", "650", "30"]),
          table(["品名", "熱量(kcal)", "熱量(kJ)"], ["見本丼", "650", "2720"]),
          table(["品名", "1食あたり熱量", "100gあたり熱量"], ["見本丼", "650", "170"]),
          table(["品名", "1食 熱量", "100g 熱量"], ["見本丼", "650", "170"]),
          table(
            ["品名", "辛さ", "熱量"],
            ["見本汁", "1", "90"],
            ["品名", "熱量", "番号"],
            ["見本丼", "650", "12"],
          ),
        ];
        expect(
          tables.map((html) => {
            const { rejectedRows, unreadLines } = checkTable(html, [createRow({ kcal: 650 })]);
            return {
              rejectedRows,
              partlyRead: unreadLines.filter(({ isPartlyRead }) => isPartlyRead),
            };
          }),
        ).toEqual(tables.map(() => ({ rejectedRows: [], partlyRead: [] })));
      });
    });

    test("同じ表の写しと外国語の写しを、書き漏らしに数えないこと", () => {
      const longCopies = `${longHtml()}${longHtml()}${longHtml().replaceAll("見本の品", "Sample ")}`;
      expect(checkTable(longCopies, longRows).unreadRows).toEqual({ count: 0, examples: [] });
      const copies = `${wideHtml}${wideHtml.replaceAll("見本丼", "Sample Bowl")}`;
      expect(checkTable(copies, [fullRow]).unreadRows).toEqual({ count: 0, examples: [] });
    });

    test("読んだ行のあるページの、外国語の名前の品は、同じ数字が2つまでなら、写しと見ずに書き漏らしに数えること", () => {
      const html = table(
        ["品名", "熱量", "食塩"],
        ["見本コーラ", "90", "0.1"],
        ["Sample Soda", "90", "0.1"],
      );
      expect(
        checkTable(html, [createRow({ name: "見本コーラ", kcal: 90, salt: 0.1 })]).unreadRows,
      ).toEqual({ count: 1, examples: ["Sample Soda 90 0.1"] });
    });

    test("値を読み違えて落ちた行があっても、書き漏らした行の数を減らさないこと", () => {
      const [first, second, third, ...rest] = longRows;
      const misread = [second, third].flatMap((row) => row ?? []);
      expect(
        checkTable(longHtml(), [first, ...misread.map((row) => ({ ...row, kcal: 9999 })), ...rest]),
      ).toMatchObject({
        rejectedRows: [{ reason: "numbers_not_on_line" }, { reason: "numbers_not_on_line" }],
        unreadRows: { count: 2, examples: ["見本の品1 501", "見本の品2 502"] },
      });
    });

    test("1食の表だけを書いたとき、100g あたりの表の行を書き漏らしに数えないこと", () => {
      const names = ["見本丼", "見本そば", "見本うどん"];
      const html = ["", "(100gあたり)"]
        .map(
          (portion, index) =>
            `<h3>栄養成分${portion}</h3>${table(["品名", "熱量"], ...names.map((name, row) => [name, String(600 - index * 450 + row)]))}`,
        )
        .join("");
      const [first, ...rest] = names.map((name, row) => createRow({ name, kcal: 600 + row }));
      const rows: NonEmpty<MenuRow> = [first ?? createRow({}), ...rest];
      expect(checkTable(html, rows)).toMatchObject({
        result: "accepted",
        unreadRows: { count: 0 },
      });
      expect(
        checkTable(html, [...rows, createRow({ size: "100gあたり", kcal: 150 })]),
      ).toMatchObject({
        rejection: { reason: "too_many_unread_rows", unreadCount: 2 },
      });
    });

    test("kcal の列が分からない表では、数えられないと出すこと", () => {
      expect(checkTable("<p>見本丼 650kcal</p>", [createRow({ kcal: 650 })])).toMatchObject({
        result: "accepted",
        unreadRows: null,
      });
    });
  });

  describe("100g あたりの列のある表", () => {
    test("1食あたりの値を受け、100g あたりの値は、大きさに 100g と書いても落とすこと", () => {
      const html = [
        table(["品名", "熱量(1食あたり)", "熱量(100gあたり)"], ["見本丼", "650", "162"]),
        `<table><tr><th rowspan=2>品名<th>1食当たり<th>100g当たり</tr>
          <tr><th>熱量<th>熱量</tr><tr><td>見本丼<td>650<td>162</tr></table>`,
      ];
      expect(html.map((source) => listReasons(source, [createRow({ kcal: 650 })]))).toEqual([
        [],
        [],
      ]);
      const per100: NonEmpty<MenuRow>[] = [
        [createRow({ kcal: 162 })],
        [createRow({ kcal: 162, size: "100gあたり" })],
      ];
      expect(html.map((source) => per100.map((rows) => listReasons(source, rows)))).toEqual([
        [["amount_per_100"], ["amount_per_100"]],
        [["amount_per_100"], ["amount_per_100"]],
      ]);
    });

    test("PDF で、まとまりの見出しが kcal の真上に無くても、近いほうの見出しで決めること", () => {
      const pages = [
        {
          cells: [
            cell("1食あたり", 1.6, 0),
            cell("100gあたり", 3.6, 0),
            ...lineOf(["品名", "熱量", "食塩", "熱量", "食塩"], 1),
            ...lineOf(["見本丼", "650", "2.5", "162", "0.6"], 2),
          ],
        },
      ];
      expect(
        [650, 162].map((kcal) =>
          listReasons(pages, [createRow({ kcal, salt: kcal === 650 ? 2.5 : 0.6 })]),
        ),
      ).toEqual([[], ["amount_per_100"]]);
    });

    test("PDF で、まとまりの見出しが左端にあっても、1食の栄養をどれも受け、100g の栄養は落とすこと", () => {
      const nutrients = ["熱量", "たんぱく質", "脂質", "炭水化物", "食塩"];
      const createPages = (per100: readonly string[]) => [
        {
          cells: [
            cell("1食あたり", 1, 0),
            cell("100gあたり", 6, 0),
            ...lineOf(["品名", ...nutrients, ...nutrients.slice(0, per100.length)], 1),
            ...lineOf(["見本丼", "650", "20.1", "15.2", "88.3", "2.5", ...per100], 2),
          ],
        },
      ];
      const tables = [createPages(["162"]), createPages(["162", "5.0", "3.8", "22.1", "0.6"])];
      expect(tables.map((pages) => listReasons(pages, [fullRow]))).toEqual([[], []]);
      expect(
        listReasons(createPages(["162", "5.0", "3.8", "22.1", "0.6"]), [{ ...fullRow, salt: 0.6 }]),
      ).toEqual(["amount_per_100"]);
    });

    test("100g の値しか無い表では、大きさに 100g か 100ml と書いた行だけを受けること", () => {
      const sources: [string, string][] = [
        ["100g", table(["品名", "熱量(kcal/100g)"], ["見本丼", "162"])],
        [
          "100gあたり",
          `<h2>栄養成分(100gあたり)</h2>${table(["品名", "熱量"], ["見本丼", "162"])}`,
        ],
        ["100ml", table(["品名", "エネルギー(100ml当り)"], ["見本丼", "162"])],
        ["100グラム", table(["品名", "熱量(100gあたり)"], ["見本丼", "162"])],
        ["100g", table(["品名", "熱量(100グラムあたり)"], ["見本丼", "162"])],
      ];
      expect(
        sources.map(([size, html]) =>
          [size, null, "並盛"].map((written) =>
            listReasons(html, [createRow({ kcal: 162, size: written })]),
          ),
        ),
      ).toEqual(sources.map(() => [[], ["amount_per_100"], ["size_not_on_line"]]));
    });

    test("kcal だけを1食の列から取り、ほかの栄養を 100g あたりの列から取った行を落とすこと", () => {
      const html = `<table>
        <tr><th rowspan=2>品名<th colspan=2>1食あたり<th colspan=2>100グラムあたり</tr>
        <tr><th>熱量<th>食塩<th>熱量<th>食塩</tr>
        <tr><td>見本丼<td>650<td>2.5<td>162<td>0.6</tr></table>`;
      expect(listReasons(html, [createRow({ kcal: 650, salt: 2.5 })])).toEqual([]);
      expect(listReasons(html, [createRow({ kcal: 650, salt: 0.6 })])).toEqual(["amount_per_100"]);
      const wide = html.replaceAll("食塩", "食塩相当量");
      expect(
        [2.5, 0.6].map((amount) =>
          listReasons(wide, [createRow({ kcal: 650, others: inGrams("食塩相当量", amount) })]),
        ),
      ).toEqual([[], ["amount_per_100"]]);
    });

    test("見出しが「100g」だけでも、1食の列がほかにあれば、100g の列の値を落とすこと", () => {
      const html = `<table><tr><th rowspan=2>品名<th>1人前<th>100g</tr>
        <tr><th>熱量<th>熱量</tr><tr><td>見本丼<td>650<td>162</tr></table>`;
      expect(listReasons(html, [createRow({ kcal: 650 })])).toEqual([]);
      expect(listReasons(html, [createRow({ kcal: 162, size: "100g" })])).toEqual([
        "amount_per_100",
      ]);
    });

    test("100g・200g が大きさの見出しとして並ぶ表の値を受けること", () => {
      const html = table(
        ["品名", "熱量", "熱量"],
        ["", "100g", "200g"],
        ["見本焼き", "250", "500"],
      );
      const rows: NonEmpty<MenuRow> = [
        createRow({ name: "見本焼き", size: "100g", kcal: 250 }),
        createRow({ name: "見本焼き", size: "200g", kcal: 500 }),
      ];
      expect(listReasons(html, rows)).toEqual([]);
      expect(listReasons(html, [createRow({ name: "見本焼き", kcal: 250 })])).toEqual([
        "amount_per_100",
      ]);
    });

    test("100g あたりの表のすぐ後にある、1食あたりの表の値を落とさないこと", () => {
      const html = `${table(["品名", "熱量(100gあたり)"], ["見本ソース", "90"])}${table(
        ["品名", "熱量"],
        ["見本丼", "650"],
      )}`;
      expect(
        listReasons(html, [
          createRow({ name: "見本ソース", size: "100gあたり", kcal: 90 }),
          createRow({ kcal: 650 }),
        ]),
      ).toEqual([]);
    });

    test("品名や大きさ、注の文に 100g とあるだけの、1食あたりの値を落とさないこと", () => {
      const html = `<p>※ソースは100gあたりの値から計算しています。</p>${table(
        ["品名", "熱量"],
        ["", "見本焼き100gの品"],
        ["見本ソース(100gあたり)", "90"],
        ["見本だれ(100gあたり)", ""],
        ["見本丼", "650"],
      )}`;
      expect(
        listReasons(html, [
          createRow({ name: "見本ソース(100gあたり)", kcal: 90 }),
          createRow({ kcal: 650 }),
        ]),
      ).toEqual([]);
    });
  });

  describe("大きさが列の見出しにあり、大きさごとに栄養が並ぶ表", () => {
    test("自分の大きさの列の値を受け、値が1つの大きさにしか無い品を、大きさが無くても受けること", () => {
      const soup = createRow({
        name: "見本汁",
        kcal: 30,
        protein: 2.1,
        fat: 0.9,
        carbohydrate: 3.2,
      });
      expect(listReasons(sizedHtml, [regularRow, largeRow, soup])).toEqual([]);
    });

    test("大きさの見出しの下に欄の帯があっても、自分の大きさの列の値だけを受けること", () => {
      const html = `<table><tr><td>品名<td>S(kcal)<td>M(kcal)</tr>
        <tr><td colspan=3>飲み物</tr><tr><td>見本茶<td>120<td>180</tr></table>`;
      expect(listReasons(html, [createTea("S", 120), createTea("M", 180)])).toEqual([]);
      expect(listReasons(html, [createTea("S", 180), createTea("M", 120)])).toEqual([
        "size_not_on_line",
        "size_not_on_line",
      ]);
    });

    test("別の大きさの列の値が、kcal でもほかの栄養でも混ざった行を落とすこと", () => {
      const edits: Partial<MenuRow>[] = [
        { ...largeRow, size: "並盛" },
        { protein: 25.4, fat: 18.9, carbohydrate: 112 },
        { others: largeRow.others },
      ];
      expect(
        edits.map((edit) => listReasons(sizedHtml, [{ ...regularRow, ...edit }, largeRow])),
      ).toEqual([["size_not_on_line"], ["size_not_on_line"], ["size_not_on_line"]]);
    });

    test("大きさと栄養の名前が1つの見出しにある表でも、別の大きさの列の値を落とすこと", () => {
      const source = table(
        ["品名", "並盛 熱量", "並盛 食塩", "大盛 熱量", "大盛 食塩"],
        ["見本丼", "650", "2.5", "820", "3.1"],
      );
      const large = createRow({ size: "大盛", kcal: 820, salt: 3.1 });
      const reasons = [2.5, 3.1].map((salt) =>
        listReasons(source, [createRow({ size: "並盛", kcal: 650, salt }), large]),
      );
      expect(reasons).toEqual([[], ["size_not_on_line"]]);
    });

    test("2つ以上の大きさに値がある品で、大きさを書かない行を落とすこと", () => {
      expect(listReasons(sizedHtml, [regularRow, largeRow, { ...largeRow, size: null }])).toEqual([
        "size_omitted",
      ]);
    });

    test("ふつうの大きさの列に大きさが書かれていなければ、大きさの無い行を受けること", () => {
      const source = table(["品名", "熱量(kcal)", "大盛(kcal)"], ["見本丼", "650", "820"]);
      expect(
        listReasons(source, [createRow({ kcal: 650 }), createRow({ size: "大盛", kcal: 820 })]),
      ).toEqual([]);
    });

    test("2段の見出しの大きさをつなげて書いた行を落とさないこと", () => {
      const nested = `<table><tr><th rowspan=2>品名<th colspan=2>温</tr>
        <tr><th>並(kcal)<th>大(kcal)</tr><tr><td>見本そば<td>410<td>520</tr></table>
        ${table(["品名", "温(kcal)"], ["見本うどん", "380"])}`;
      expect(
        listReasons(nested, [
          createRow({ name: "見本そば", size: "温並", kcal: 410 }),
          createRow({ name: "見本うどん", size: "温", kcal: 380 }),
        ]),
      ).toEqual([]);
    });

    test("大きさが行にも書かれた品を、上の別の表の見出しの大きさで落とさないこと", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "", "大盛(kcal)"], 0),
            ...lineOf(["見本丼", "", "820"], 1),
            ...lineOf(["品名", "大きさ", "熱量(kcal)"], 3),
            ...lineOf(["見本そば", "並盛", "410"], 4),
          ],
        },
      ];
      expect(
        listReasons(pages, [
          createRow({ size: "大盛", kcal: 820 }),
          createRow({ name: "見本そば", size: "並盛", kcal: 410 }),
        ]),
      ).toEqual([]);
    });
  });

  describe("欄のある表", () => {
    test("欄が見出しの行にあれば、すぐ上の見出しと違う欄の行を落とすこと", () => {
      expect(listReasons(bandedHtml, sectionedRows)).toEqual([]);
      expect(listReasons(bandedHtml, swapSections(sectionedRows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("ほかの欄の名前を含むだけの文を、欄の見出しと見ないこと", () => {
      const html = bandedHtml.replace(
        "<tr><td>見本そば",
        "<tr><td colspan=2>丼ものと一緒にどうぞ</tr><tr><td>見本そば",
      );
      expect(listReasons(html, sectionedRows)).toEqual([]);
      expect(listReasons(html, swapSections(sectionedRows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("欄の見出しに言葉が足されていても、その前の欄の行と見ないこと", () => {
      const html = bandedHtml.replace("麺類", "麺類(温・冷)");
      expect(listReasons(html, sectionedRows)).toEqual([]);
      const rows: [MenuRow, MenuRow] = [
        sectionedRows[0],
        createRow({ section: "麺類(温・冷)", name: "見本そば", kcal: 410 }),
      ];
      expect(listReasons(html, rows)).toEqual([]);
      expect(listReasons(html, swapSections(rows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("一部の見出しだけに飾りや言葉が足されていても、その前の欄の行と見ないこと", () => {
      const headings = ["麺類メニュー", "■麺類", "【期間限定】麺類", "麺類 Noodles"];
      expect(
        headings.map((heading) => listReasons(bandedHtml.replace("麺類", heading), sectionedRows)),
      ).toEqual(headings.map(() => []));
    });

    test("品名と大きさが1つのセルにある行を、そのセルの上の欄の見出しと照らすこと", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["品名", "", "熱量"], 0),
            ...lineOf(["丼もの"], 1),
            ...lineOf(["見本丼並盛", "", "650"], 2),
            ...lineOf(["麺類"], 3),
            ...lineOf(["見本そば並盛", "", "410"], 4),
          ],
        },
      ];
      expect(listReasons(pages, sectionedRows)).toEqual([]);
      expect(listReasons(pages, swapSections(sectionedRows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("欄の見出しが2段続くとき、どちらの欄の名前でも受け、離れた欄の名前は落とすこと", () => {
      const html = bandedHtml.replace(
        "<tr><td>見本そば",
        "<tr><td colspan=2>冬の品</tr><tr><td>見本うどん<td>380</tr><tr><td>見本そば",
      );
      const [rice, noodle] = sectionedRows;
      const winter = createRow({ section: "冬の品", name: "見本うどん", kcal: 380 });
      expect(listReasons(html, [rice, noodle, winter])).toEqual([]);
      expect(listReasons(html, [rice, { ...noodle, section: "丼もの" }, winter])).toEqual([
        "section_of_another_row",
      ]);
    });

    test("欄が行をまたぐセルにあれば、その行の欄と違う行を落とすこと", () => {
      const html = `<table><tr><th>欄<th>品名<th>熱量</tr>
        <tr><td rowspan=2>丼もの<td>見本丼<td>650</tr><tr><td>見本カツ丼<td>890</tr>
        <tr><td>麺類<td>見本そば<td>410</tr></table>`;
      const rows: NonEmpty<MenuRow> = [
        ...sectionedRows,
        createRow({ section: "丼もの", name: "見本カツ丼", kcal: 890 }),
      ];
      expect(listReasons(html, rows)).toEqual([]);
      expect(listReasons(html, swapSections(rows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("欄が表のすぐ前の見出しにあれば、その見出しと違う欄の行を落とすこと", () => {
      const html = `<h3>丼もの</h3>${table(["品名", "熱量"], ["見本丼", "650"])}
        <h3>麺類</h3>${table(["品名", "熱量"], ["見本そば", "410"])}`;
      expect(listReasons(html, sectionedRows)).toEqual([]);
      expect(listReasons(html, swapSections(sectionedRows))).toEqual([
        "section_of_another_row",
        "section_of_another_row",
      ]);
    });

    test("欄の名前が表の前にまとめて並ぶだけで、どの行の欄か分からなければ、落とさないこと", () => {
      const html = `<ul><li>丼もの<li>麺類</ul>${table(["品名", "熱量"], ["見本丼", "650"])}
        ${table(["品名", "熱量"], ["見本そば", "410"])}`;
      expect(listReasons(html, sectionedRows)).toEqual([]);
    });

    test("品名がほかの欄の名前と同じでも、見出しに注が付いていても、落とさないこと", () => {
      const html = table(
        ["品名", "熱量"],
        ["カレー", ""],
        ["見本カレー", "700"],
        ["人気の品 ※数量限定", ""],
        ["カレー", "720"],
        ["見本丼", "650"],
      );
      expect(
        listReasons(html, [
          createRow({ section: "カレー", name: "見本カレー", kcal: 700 }),
          createRow({ section: "人気の品", name: "カレー", kcal: 720 }),
          createRow({ section: "人気の品", kcal: 650 }),
        ]),
      ).toEqual([]);
    });

    test("PDF で、欄が行のまとまりの左の中央にあり、上にほかの欄があっても、落とさないこと", () => {
      const pages = [
        {
          cells: [
            ...lineOf(["", "品名", "熱量"], 0),
            ...["見本丼", "見本カツ丼", "見本そば", "見本うどん"].flatMap((name, index) =>
              lineOf(["", name, String(410 + index)], index + 1),
            ),
            cell("丼もの", 0, 1.5),
            cell("麺類", 0, 3.5),
          ],
        },
      ];
      expect(
        listReasons(pages, [
          createRow({ section: "丼もの", kcal: 410 }),
          createRow({ section: "丼もの", name: "見本カツ丼", kcal: 411 }),
          createRow({ section: "麺類", name: "見本そば", kcal: 412 }),
          createRow({ section: "麺類", name: "見本うどん", kcal: 413 }),
        ]),
      ).toEqual([]);
    });
  });

  describe("100g あたりの文のある表", () => {
    test("見出しでなく文や注にだけあれば、行を落とさず、文があると出すこと", () => {
      const source = table(["品名", "熱量"], ["見本丼", "650"]);
      const texts = [
        "",
        "<p>※100gあたり</p>",
        "<p>栄養成分は100グラムあたりの値です</p>",
        "<p>値は100ml当たりで計算しています。</p>",
      ];
      expect(
        texts.map((text) => {
          const { rejectedRows, hasNotePer100 } = checkTable(`${text}${source}`, [
            createRow({ kcal: 650 }),
          ]);
          return { rejectedRows, hasNotePer100 };
        }),
      ).toEqual(
        [false, true, true, true].map((hasNotePer100) => ({ rejectedRows: [], hasNotePer100 })),
      );
    });

    test("100g あたりが見出しにだけあれば、文があると出さないこと", () => {
      const html = `<h2>栄養成分(100gあたり)</h2>${table(["品名", "熱量"], ["見本丼", "162"])}`;
      expect(checkTable(html, [createRow({ kcal: 162, size: "100g" })])).toMatchObject({
        rejectedRows: [],
        hasNotePer100: false,
      });
    });
  });

  describe("表の速さ", () => {
    test("単位つきの値が2000行並ぶ表を、テストの制限時間の中で確かめること", () => {
      const [first = fullRow, ...rest] = Array.from({ length: 2000 }, (_, index) => {
        const [protein, fat, carbohydrate] = [
          10 + (index % 20),
          5 + (index % 30),
          50 + (index % 70),
        ];
        const kcal = protein * 4 + fat * 9 + carbohydrate * 4;
        return { ...fullRow, name: `見本${index}番の品`, kcal, protein, fat, carbohydrate };
      });
      const html = table(
        ["品名", "熱量", "たんぱく質", "脂質", "炭水化物", "食塩"],
        ...[first, ...rest].map(({ name, kcal, protein, fat, carbohydrate, salt }) => [
          name,
          `${kcal}kcal`,
          ...[protein, fat, carbohydrate, salt].map((amount) => `${amount}g`),
        ]),
      );
      expect(listReasons(html, [first, ...rest])).toEqual([]);
    });
  });

  describe("表の日付", () => {
    test("使った表の日付を出し、書かれていなければ null にすること", () => {
      const source = table(["品名", "熱量"], ["見本丼", "650"]);
      const dates = ["", "<p>2026年11月1日 更新(2026年12月31日 発売)</p>"].map(
        (text) => checkTable(`${text}${source}`, [createRow({ kcal: 650 })]).tableDate,
      );
      expect(dates).toEqual([null, "2026-11-01"]);
    });
  });
});

const createTea = (size: string, kcal: number): MenuRow =>
  createRow({ section: "飲み物", name: "見本茶", size, kcal });

const fullRow = createRow({
  kcal: 650,
  protein: 20.1,
  fat: 15.2,
  carbohydrate: 88.3,
  salt: 2.5,
});

const twoUpHeadings = ["品名", "熱量", "たんぱく質", "脂質", "炭水化物", "食塩相当量"];
const twoUpHtml = table(
  [...twoUpHeadings, ...twoUpHeadings],
  [
    "チーズ見本丼",
    "650",
    "20.1",
    "15.2",
    "88.3",
    "2.5",
    "見本丼",
    "520",
    "16.3",
    "9.4",
    "80.2",
    "2.1",
  ],
);
const twoUpRows: [MenuRow, MenuRow] = [
  { ...fullRow, name: "チーズ見本丼" },
  { ...fullRow, kcal: 520, protein: 16.3, fat: 9.4, carbohydrate: 80.2, salt: 2.1 },
];

const swapNames = ([left, right]: [MenuRow, MenuRow]): NonEmpty<MenuRow> => [
  { ...right, name: left.name },
  { ...left, name: right.name },
];

const blankLeftHtml = table(
  ["品名", "熱量", "品名", "熱量"],
  ["チーズ見本丼", "650", "見本そば", "410"],
  ["見本丼", "", "見本うどん", "380"],
);
const blankLeftRows: NonEmpty<MenuRow> = [
  createRow({ name: "チーズ見本丼", kcal: 650 }),
  createRow({ name: "見本そば", kcal: 410 }),
  createRow({ name: "見本うどん", kcal: 380 }),
];

const centeredTwoUpPages: SourcePage[] = [
  {
    cells: [
      ...lineOf(["品名", "大きさ", "熱量", "食塩", "品名", "大きさ", "熱量", "食塩"], 0),
      ...lineOf(["", "並盛", "500", "2.1", "", "並盛", "710", "3.1"], 1),
      ...lineOf(["", "大盛", "640", "2.6", "", "大盛", "850", "3.7"], 2),
      cell("見本丼", 0, 1.5),
      cell("見本うどん", 4, 1.5),
    ],
  },
];
const centeredTwoUpRows: NonEmpty<MenuRow> = [
  createRow({ size: "並盛", kcal: 500, salt: 2.1 }),
  createRow({ size: "大盛", kcal: 640, salt: 2.6 }),
  createRow({ name: "見本うどん", size: "並盛", kcal: 710, salt: 3.1 }),
  createRow({ name: "見本うどん", size: "大盛", kcal: 850, salt: 3.7 }),
];

const wideHtml = table(
  [
    "品名",
    "エネルギー(kcal)",
    "たんぱく質(g)",
    "脂質(g)",
    "飽和脂肪酸(g)",
    "炭水化物(g)",
    "糖質(g)",
    "ナトリウム(mg)",
    "食塩相当量(g)",
  ],
  ["見本丼", "650", "20.1", "15.2", "4.1", "88.3", "80.2", "984", "2.5"],
);

const createLongRow = (number: number): MenuRow =>
  createRow({ name: `見本の品${number}`, kcal: 500 + number });
const createLongRows = (firstNumber: number, count: number): NonEmpty<MenuRow> => [
  createLongRow(firstNumber),
  ...Array.from({ length: count - 1 }, (_, index) => createLongRow(firstNumber + index + 1)),
];
const longRows = createLongRows(0, 20);

const hotAndColdTables = [
  "<table><tr><th rowspan=2>品名<th colspan=2>熱量(kcal)<th rowspan=2>価格</tr><tr><th>温<th>冷</tr><tr><td>見本丼<td>650<td>640<td>700</tr><tr><td>見本汁<td>90<td>―<td>300</tr></table>",
  table(
    ["品名", "温(kcal)", "冷(kcal)", "価格"],
    ["見本丼", "650", "640", "700"],
    ["見本汁", "90", "―", "300"],
  ),
];
const longHtml = (moreLines = ""): string =>
  `<table><tr><th>品名<th>熱量(kcal)</tr>${longRows
    .map(({ name, kcal }) => `<tr><td>${name}<td>${kcal}</tr>`)
    .join("")}${moreLines}</table>`;

const bandedHtml = `<table><tr><th>品名<th>熱量</tr>
  <tr><td colspan=2>丼もの</tr><tr><td>見本丼<td>650</tr>
  <tr><td colspan=2>麺類</tr><tr><td>見本そば<td>410</tr></table>`;
const sectionedRows: [MenuRow, MenuRow] = [
  createRow({ section: "丼もの", kcal: 650 }),
  createRow({ section: "麺類", name: "見本そば", kcal: 410 }),
];

const swapSections = ([first, second, ...rest]: NonEmpty<MenuRow>): NonEmpty<MenuRow> => [
  { ...first, section: second?.section ?? null },
  ...(second === undefined ? [] : [{ ...second, section: first.section }]),
  ...rest,
];

const inGrams = (nutrient: string, amount: number): MenuRow["others"] => [
  { nutrient, amount, unit: "g" },
];

const putUnderBand = (band: string): string =>
  `<table><tr><th>品名<th>熱量(kcal)<th>たんぱく質<th>脂質<th>炭水化物<th>食塩</tr>
    <tr><td colspan=6>${band}</tr>
    <tr><td>見本そば<td>410<td>15.3<td>9.4<td>66.1<td>3</tr></table>`;

const sizedHeadings = "<th>熱量<th>たんぱく質<th>脂質<th>炭水化物<th>糖質";
const sizedHtml = `<table><tr><th rowspan=2>品名<th colspan=5>並盛<th colspan=5>大盛</tr>
  <tr>${sizedHeadings}${sizedHeadings}</tr>
  <tr><td>見本丼<td>650<td>20.1<td>15.2<td>88.3<td>80.2<td>820<td>25.4<td>18.9<td>112<td>99.4</tr>
  <tr><td>見本汁<td>30<td>2.1<td>0.9<td>3.2<td>3<td><td><td><td><td></tr></table>`;
const regularRow = createRow({
  size: "並盛",
  kcal: 650,
  protein: 20.1,
  fat: 15.2,
  carbohydrate: 88.3,
  others: inGrams("糖質", 80.2),
});
const largeRow = createRow({
  size: "大盛",
  kcal: 820,
  protein: 25.4,
  fat: 18.9,
  carbohydrate: 112,
  others: inGrams("糖質", 99.4),
});
