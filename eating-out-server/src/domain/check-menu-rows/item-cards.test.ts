import { beforeEach, describe, expect, test } from "vitest";
import type { MenuRow } from "../menu-row";
import { createRow, listReasons, table } from "./testing/check-table";

describe("1つの欄に品名と熱量を書いた品が、横に並ぶ表", () => {
  let negi: MenuRow;
  let plain: MenuRow;
  let special: MenuRow;
  beforeEach(() => {
    negi = createRow({ name: "ねぎ見本丼", kcal: 621, salt: 7.1 });
    plain = createRow({ kcal: 613, salt: 6.8 });
    special = createRow({ name: "★見本丼スペシャル", kcal: 881, salt: 8.3 });
  });

  test("名前がほかの品の名前に含まれる品も受けること", () => {
    expect(listReasons(cards, [negi, plain, special])).toEqual([]);
  });

  test("隣の品の値が1つでも混ざった行を落とすこと", () => {
    const wrongValues: Partial<MenuRow>[] = [
      { kcal: 881, salt: 8.3 },
      { salt: 8.3 },
      { kcal: 621 },
    ];
    expect(
      wrongValues.map((values) => listReasons(cards, [negi, { ...plain, ...values }, special])),
    ).toEqual(wrongValues.map(() => ["line_of_another_item"]));
  });

  test("書き漏らした隣の品の値を、名前の頭が同じ品の値として受けないこと", () => {
    expect(listReasons(cards, [negi, { ...plain, kcal: 881, salt: 8.3 }])).toContain(
      "line_of_another_item",
    );
  });

  test("スープを残した場合のような、2つめの熱量からの値を受けないこと", () => {
    const wrongValues: Partial<MenuRow>[] = [{ kcal: 545, salt: 4.2 }, { salt: 4.2 }];
    expect(
      wrongValues.map((values) => listReasons(cards, [negi, { ...plain, ...values }, special])),
    ).toEqual(wrongValues.map(() => ["line_of_another_item"]));
  });

  test("ほかの品の名前か説明の文にしか名前が無い品の値にしないこと", () => {
    const pages = [
      table(["ねぎ見本丼 621kcal 食塩相当量7.1g", "見本丼セット 見本丼と味噌汁 900kcal"]),
      table(
        ["品名", "説明", "熱量", "食塩"],
        ["ねぎ見本丼", "見本丼にたっぷりのねぎ", "621", "7.1"],
      ),
    ];
    const set = createRow({ name: "見本丼セット", kcal: 900 });
    expect([
      listReasons(pages[0] ?? "", [negi, set, createRow({ kcal: 900 })]),
      listReasons(pages[1] ?? "", [negi, createRow({ kcal: 621, salt: 7.1 })]),
    ]).toEqual([["name_not_on_line"], ["name_not_on_line"]]);
  });

  test("熱量か食塩だけが別の欄にあるとき、名前を含み合う隣の品の値を受けないこと", () => {
    const sources = [
      ["見本丼 613kcal", "食塩相当量6.8g", "ねぎ見本丼 621kcal", "食塩相当量7.1g"],
      ["見本丼 613kcal 食塩相当量6.8g", "糖質オフ見本丼 621kcal 食塩相当量7.1g"],
      [
        "ねぎ見本丼 621kcal 食塩相当量7.1g",
        "見本丼(特製) 621kcal 食塩相当量7.1g",
        "見本丼 613kcal",
      ],
    ];
    expect(
      sources.map((texts) =>
        listReasons(table(texts), [
          { ...plain, kcal: texts.length === 4 ? 613 : 621, salt: 7.1 },
          texts.length === 2 ? { ...negi, name: "糖質オフ見本丼" } : negi,
        ]),
      ),
    ).toEqual([["name_not_on_line"], ["line_of_another_item"], ["name_not_on_line"]]);
  });

  test("大きさごとの欄と、栄養の名前で始まる隣の欄の値を受けること", () => {
    const sized = [
      createRow({ size: "M", kcal: 613 }),
      createRow({ size: "L", kcal: 820 }),
    ] as const;
    expect([
      listReasons(table(["見本丼 M 613kcal", "L 820kcal"]), [...sized]),
      listReasons(table(["見本丼 M 613kcal", "見本丼 L 820kcal"]), [...sized]),
      listReasons(table(["見本丼 30kcalのソース付き", "熱量 613kcal"]), [createRow({ kcal: 613 })]),
    ]).toEqual([[], [], []]);
  });
});

const cards = table([
  "ねぎ見本丼 1,020円 621kcal 食塩相当量7.1g",
  "見本丼 860円 613kcal 食塩相当量6.8g スープを半分残した場合、 545kcal 食塩相当量4.2g",
  "★見本丼スペシャル 1,210円 881kcal 食塩相当量8.3g",
]);
