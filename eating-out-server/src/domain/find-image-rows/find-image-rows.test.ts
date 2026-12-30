import { describe, expect, test } from "vitest";
import { createRow, readHtml, table } from "../check-menu-rows/testing/check-table";
import type { MenuRow } from "../menu-row";
import { toSourceLines } from "../to-source-lines";
import { findImageRows } from "./index";

describe("画像として2回読んだ行を、取り出せた文字と照らすこと", () => {
  test("字の壊れた品名でも、すぐ右に値が並ぶ行なら残すこと", () => {
    expect(keep([cheese, pine])).toEqual(["チーズ見本丼 863", "パイン見本丼 1051"]);
  });

  test("2回とも隣の品の値で読んでも、残さないこと", () => {
    expect(keep([{ ...cheese, kcal: 1051, salt: 4.1 }, pine])).toEqual(["パイン見本丼 1051"]);
  });

  test("隣の品が2回で食い違っていても、その品の値を残さないこと", () => {
    expect(findImageRows([{ ...neighborMisread, lines: linesOf(brokenTable) }]).rows).toEqual([]);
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
    expect(findImageRows([readingOfEatIn, readingOfToGo]).rows).toEqual([cheese, pine, toGo]);
  });

  test("別の枚の同じ名前の品だけが落ちたら、残した品があっても、落ちたことを返すこと", () => {
    expect(findImageRows([readingOfEatIn, misreadToGo])).toEqual({
      rows: [cheese, pine],
      rejectedRows: [{ name: "チーズ見本丼", size: null, reason: "numbers_not_on_line" }],
    });
  });

  test("同じ枚の同じ名前の品の片方だけが落ちたら、残した品があっても、落ちたことを返すこと", () => {
    expect(findImageRows([misreadBesideEatIn])).toEqual({
      rows: [cheese, pine],
      rejectedRows: [{ name: "チーズ見本丼", size: null, reason: "numbers_not_on_line" }],
    });
  });

  test("頼んだ枚の外にある品を書いても、その枚で残した品と同じ値なら、落ちたとしないこと", () => {
    expect(findImageRows([readingOfEatIn, readingOutsidePages])).toEqual({
      rows: [cheese, pine],
      rejectedRows: [],
    });
  });

  test("残さなかった行を、理由と一緒に返すこと", () => {
    expect(findImageRows([{ ...misread, lines: linesOf(brokenTable) }])).toEqual({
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

const keep = (rows: MenuRow[], written = brokenTable): string[] =>
  findImageRows([{ first: rows, second: rows, lines: linesOf(written) }]).rows.map(
    ({ name, kcal }) => `${name} ${kcal}`,
  );
