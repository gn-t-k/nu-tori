import { describe, expect, test } from "vitest";
import { createRow, readHtml, table } from "../check-menu-rows/testing/check-table";
import type { MenuRow } from "../menu-row";
import { toSourceLines } from "../to-source-lines";
import { findImageRows, type ImageReading } from "./index";

describe("画像として2回読んだ行を、取り出せた文字と照らすこと", () => {
  test("字の壊れた品名でも、すぐ右に値が並ぶ行なら残すこと", () => {
    expect(keep([cheese, pine])).toEqual(["チーズ見本丼 863", "パイン見本丼 1051"]);
  });

  test("2回とも隣の品の値で読んでも、残さないこと", () => {
    expect(keep([{ ...cheese, kcal: 1051, salt: 4.1 }, pine])).toEqual(["パイン見本丼 1051"]);
  });

  test("隣の品が2回で食い違っていても、その品の値を残さないこと", () => {
    expect(find([{ ...neighborMisread, lines: linesOf(brokenTable) }]).rows).toEqual([]);
  });

  test("隣の品が2回とも書き漏らされていても、その品の値を残さないこと", () => {
    expect(keep([cheeseWithPine])).toEqual([]);
  });

  test("同じ行にある2つの品の値を混ぜた行は、残さないこと", () => {
    expect(keep([{ ...cheese, salt: 4.1 }, pine])).toEqual(["パイン見本丼 1051"]);
  });

  test("値の前の文字が、2つの品のどちらとも同じくらい似ていれば、どちらも残さないこと", () => {
    const rows = ["大見本", "小見本"].map((name) => createRow({ name, kcal: 300 }));
    expect(keep(rows, [["見本", "300"]])).toEqual([]);
  });

  test("大きさが行から分からない品は、値が並ぶ行があれば残すこと", () => {
    const sizes = [
      createRow({ name: "見本丼", size: "S", kcal: 500 }),
      createRow({ name: "見本丼", size: "L", kcal: 900 }),
    ];
    expect(
      keep(sizes, [
        ["見本丼", "500"],
        ["見本丼", "900"],
      ]),
    ).toEqual(["見本丼 500", "見本丼 900"]);
  });

  test("行に大きさも書いてあれば、書き漏らされた大きさの値を、ほかの大きさの値にしないこと", () => {
    const written = [
      ["見本丼", "S", "500"],
      ["見本丼", "L", "900"],
    ];
    expect(keep([createRow({ name: "見本丼", size: "S", kcal: 900 })], written)).toEqual([]);
    expect(keep([createRow({ name: "見本丼", size: "S", kcal: 500 })], written)).toEqual([
      "見本丼 500",
    ]);
  });

  test("別の枚に、同じ名前で値の違う品があっても、どちらも残すこと", () => {
    expect(find([readingOfEatIn, readingOfToGo]).rows).toEqual([cheese, pine, toGo]);
  });

  test("別の枚の同じ名前の品だけが落ちたら、片方の値だけを残さないこと", () => {
    expect(find([readingOfEatIn, misreadToGo])).toEqual({
      rows: [pine],
      rejectedRows: [{ name: "チーズ見本丼", size: null, reason: "numbers_not_on_line" }],
    });
  });

  test("同じ枚の同じ名前の品の片方だけが落ちても、もう片方の値を残さないこと", () => {
    expect(find([misreadBesideEatIn])).toEqual({
      rows: [pine],
      rejectedRows: [{ name: "チーズ見本丼", size: null, reason: "numbers_not_on_line" }],
    });
  });

  test("頼んだ枚の外にある品を書いても、その枚で残した品と同じ値なら、落ちたとしないこと", () => {
    expect(find([readingOfEatIn, readingOutsidePages])).toEqual({
      rows: [cheese, pine],
      rejectedRows: [],
    });
  });

  test("頼んだ枚の外にある品を書いても、その枚を頼んだ読みに無ければ、同じ名前の品を残すこと", () => {
    expect(find([strayedToGo, unreadToGo])).toEqual({
      rows: [cheese, pine],
      rejectedRows: [],
    });
  });

  describe("片方の読みだけが品を書いた枚があるとき", () => {
    test("1回目だけが書いた値で、ほかの枚で残した同じ品を落とさないこと", () => {
      expect(
        find([largeBowlReadTwice, { first: onlyInSomeShops, second: [], lines: undefined }]),
      ).toEqual({ rows: [largeBowl], rejectedRows: [rejectedUdon] });
    });

    test("2回目だけが書いた値で、ほかの枚で残した同じ品を落とさないこと", () => {
      expect(
        find([largeBowlReadTwice, { first: [], second: onlyInSomeShops, lines: undefined }]),
      ).toEqual({ rows: [largeBowl], rejectedRows: [rejectedUdon] });
    });

    test("書かれた品に大きさが無ければ、同じ名前の品を残さないこと", () => {
      expect(
        find([largeBowlReadTwice, { first: [], second: [largeBowlWithoutSize], lines: undefined }])
          .rows,
      ).toEqual([]);
    });

    test("書かれた品だけが持ち帰りなら、同じ名前の品を残さないこと", () => {
      expect(
        find([largeBowlReadTwice, { first: [], second: [largeBowlToGo], lines: undefined }]).rows,
      ).toEqual([]);
    });
  });

  test("字の壊れた品名は、ほかの読みの同じ品名に直してから照らすこと", () => {
    expect(find([cheeseBrokenOnce])).toEqual({ rows: [cheese, pine], rejectedRows: [] });
  });

  test("字の壊れた品名を1つに直せなければ、残さないこと", () => {
    expect(keep([brokenCheese])).toEqual([]);
    expect(keep([brokenCheese, cheeseOfOtherValue, similarToCheese])).toEqual([]);
  });

  test("落ちた品の字が壊れていても、別の枚の同じ名前の品を残さないこと", () => {
    expect(find([misreadBrokenCheese, readingOfToGo]).rows).toEqual([pine]);
  });

  test("区分に書かれた大きさを、大きさとして読むこと", () => {
    expect(find([sizeInSectionOnce]).rows).toEqual([smallBowl]);
  });

  test("持ち帰り用の表の品は、持ち帰りの区分にすること", () => {
    const rows = [toGo, { ...pine, section: "丼" }, { ...cheese, section: "\u0201" }];
    const written = readTwice(...rows.map((row) => ({ ...row, isTakeoutOnly: true })));
    expect(find([{ ...written, lines: undefined }]).rows.map(({ section }) => section)).toEqual([
      "持ち帰り",
      "持ち帰り 丼",
      "持ち帰り",
    ]);
  });

  test("字の壊れた品名を、値の違う別の品の名前に直さないこと", () => {
    const rows = [
      createRow({ name: "\u0201見本丼", size: "大", kcal: 900 }),
      createRow({ name: "豚見本丼", size: "大", kcal: 700 }),
    ];
    expect(find([{ first: rows, second: rows, lines: undefined }])).toEqual({
      rows: [],
      rejectedRows: [{ name: "豚見本丼", size: "大", reason: "conflicting_values" }],
    });
  });

  test("正規化で形の変わる壊れた字でも、落ちた品と同じ名前の品を残さないこと", () => {
    expect(
      ["\u01C6", "\uE001"].map((letter) => find([misreadWith(letter), readingOfToGo]).rows),
    ).toEqual([[pine], [pine]]);
  });

  test("ほとんどの字が壊れて落ちた品名で、似た長さのほかの品まで落とさないこと", () => {
    expect(find([shortBrokenOnce])).toEqual({ rows: bowls, rejectedRows: [] });
  });

  test("字の壊れた行と同じ値の品が2つあっても、どちらも残すこと", () => {
    expect(find([brokenBesideSameValues])).toEqual({ rows: sameValues, rejectedRows: [] });
  });

  test("区分と大きさの両方に大きさがあれば、区分も残すこと", () => {
    expect(
      find([readTwice(...warmRegular)].map((one) => ({ ...one, lines: undefined }))).rows,
    ).toEqual(warmRegular);
  });

  test("大きさを書き落としただけの行で、ほかの大きさの値まで落とさないこと", () => {
    expect(find([sizeOmittedOnce])).toEqual({ rows: [smallBowl, largeBowl], rejectedRows: [] });
  });

  test("大きさを書かずに落ちた品があれば、同じ名前のどの大きさの値も残さないこと", () => {
    expect(find([misreadCheese, readingOfSmallToGo]).rows).toEqual([pine]);
  });

  test("残さなかった行を、理由と一緒に返すこと", () => {
    expect(find([{ ...misread, lines: linesOf(brokenTable) }])).toEqual({
      rows: [],
      rejectedRows: [
        { name: "チーズ見本丼", size: null, reason: "numbers_not_on_line" },
        { name: "パイン見本丼", size: null, reason: "conflicting_values" },
      ],
    });
  });
});

const cheese = createRow({ name: "チーズ見本丼", kcal: 863, salt: 3.2 });
const pine = createRow({ name: "パイン見本丼", kcal: 1051, salt: 4.1 });
const misread = {
  first: [{ ...cheese, kcal: 999 }, pine],
  second: [
    { ...cheese, kcal: 999 },
    { ...pine, kcal: 1052 },
  ],
};
const cheeseWithPine = { ...cheese, kcal: 1051, salt: 4.1 };
const neighborMisread = {
  first: [cheeseWithPine, pine],
  second: [cheeseWithPine, { ...pine, kcal: 1052 }],
};
const brokenTable = [["\u0201ーズ見本丼", "863", "3.2", "パイン見本丼", "1051", "4.1"]];

const linesOf = (rows: string[][]) => toSourceLines(readHtml(table(...rows)));

const toGo = { ...cheese, kcal: 848, salt: 4.1 };
const wrongToGo = { ...toGo, kcal: 999 };
const readingOfEatIn = {
  first: [cheese, pine],
  second: [cheese, pine],
  lines: linesOf(brokenTable),
};
const readingOfToGo = {
  first: [toGo],
  second: [toGo],
  lines: linesOf([["チーズ見本丼", "848", "4.1"]]),
};

const misreadToGo = { ...readingOfToGo, first: [wrongToGo], second: [wrongToGo] };
const misreadBesideEatIn = {
  first: [cheese, pine, wrongToGo],
  second: [cheese, pine, wrongToGo],
  lines: linesOf([...brokenTable, ["\u0201ーズ見本丼", "848", "4.1"]]),
};
const readingOutsidePages = { ...readingOfToGo, first: [cheese], second: [cheese] };

const unreadToGo = { ...readingOfToGo, first: [], second: [] };
const strayedToGo = { ...readingOfEatIn, first: [cheese, pine, toGo] };

const brokenCheese = { ...cheese, name: "\u0201ーズ見本丼" };
const cheeseOfOtherValue = { ...cheese, kcal: 500 };
const similarToCheese = { ...cheeseOfOtherValue, name: "ナーズ見本丼" };
const cheeseBrokenOnce = { ...readingOfEatIn, first: [brokenCheese, pine] };
const readTwice = (...rows: WrittenRow[]) => ({ ...readingOfEatIn, first: rows, second: rows });
const misreadCheese = readTwice({ ...cheese, kcal: 999 }, pine);
const misreadBrokenCheese = readTwice({ ...brokenCheese, kcal: 999 }, pine);
const misreadWith = (letter: string) =>
  readTwice({ ...cheese, name: `${letter}ーズ見本丼`, kcal: 999 }, pine);
const bowls = ["牛丼", "豚丼"].map((name, index) =>
  createRow({ name, size: "大盛", kcal: 700 + index }),
);
const shortBrokenOnce = {
  first: [...bowls, createRow({ name: "\u0201丼", size: "大盛", kcal: 555 })],
  second: bowls,
  lines: undefined,
};
const sameValues = ["牛見本丼", "豚見本丼"].map((name) => createRow({ name, kcal: 700 }));
const brokenBesideSameValues = {
  first: [...sameValues, createRow({ name: "\u0201見本丼", kcal: 700 })],
  second: sameValues,
  lines: undefined,
};
const warmRegular = [createRow({ name: "見本そば", section: "並", size: "温", kcal: 400 })];
const smallToGo = { ...toGo, size: "S" };
const readingOfSmallToGo = { ...readingOfToGo, first: [smallToGo], second: [smallToGo] };

const smallBowl = createRow({ name: "見本丼", size: "S", kcal: 500 });
const largeBowl = { ...smallBowl, size: "L", kcal: 900 };
const sizeOmittedOnce = {
  first: [smallBowl, largeBowl, { ...smallBowl, size: null }],
  second: [smallBowl, largeBowl],
  lines: undefined,
};
const largeBowlReadTwice = { first: [largeBowl], second: [largeBowl], lines: undefined };
const largeBowlWithoutSize = { ...largeBowl, size: null, kcal: 500 };
const largeBowlToGo = { ...largeBowl, kcal: 880, isTakeoutOnly: true };
const onlyInSomeShops = [{ ...largeBowl, kcal: 901 }, createRow({ name: "見本うどん", kcal: 400 })];
const rejectedUdon = { name: "見本うどん", size: null, reason: "conflicting_values" };
const sizeInSectionOnce = {
  first: [{ ...smallBowl, size: null, section: "S" }],
  second: [smallBowl],
  lines: linesOf([["見本丼", "500"]]),
};

type WrittenRow = MenuRow & { isTakeoutOnly?: boolean };
type WrittenReading = {
  first: readonly WrittenRow[];
  second: readonly WrittenRow[];
  lines: ImageReading["lines"];
};

const find = (readings: readonly WrittenReading[]) =>
  findImageRows(
    readings.map(({ first, second, lines }) => ({
      first: first.map(toImageRow),
      second: second.map(toImageRow),
      lines,
    })),
  );

const toImageRow = (row: WrittenRow) => ({ isTakeoutOnly: false, ...row });

const keep = (rows: MenuRow[], written = brokenTable): string[] =>
  find([{ first: rows, second: rows, lines: linesOf(written) }]).rows.map(
    ({ name, kcal }) => `${name} ${kcal}`,
  );
