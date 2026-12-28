import { describe, expect, test } from "vitest";
import { toSourceLines } from "./index";

describe("文字のかたまりを行にすること", () => {
  test("1文字ずつ、または数字の途中で分かれた文字を、1つのセルにつなぐこと", () => {
    expect(listCellTexts(["見", "本", "丼", " ", "65", "0"])).toEqual([["見本丼", "650"]]);
  });

  test("間のあいた文字を、別のセルのままにすること", () => {
    expect(listCellTexts(["見本丼", " ", "650", " ", "11.2"])).toEqual([["見本丼", "650", "11.2"]]);
  });

  test("幅の無い文字を除き、それだけのセルを捨てること", () => {
    expect(listCellTexts(["見\u200B本\u2060丼", " ", "\uFEFF", " ", "6\u200C5\u200D0"])).toEqual([
      ["見本丼", "650"],
    ]);
  });

  test("記号や漢字の字形を選ぶだけの、見えない文字を除くこと", () => {
    expect(listCellTexts(["見本®\u{FE0E}丼", " ", "葛\u{E0100}湯"])).toEqual([["見本®丼", "葛湯"]]);
  });
});

const listCellTexts = (parts: readonly string[]): string[][] => {
  const height = 10;
  const cells = parts.flatMap((text, index) => {
    const x = parts.slice(0, index).join("").length * height;
    return text === " " ? [] : [{ text, x, y: 0, width: text.length * height, height }];
  });
  return toSourceLines([{ cells }]).map((line) => line.cells.map(({ text }) => text));
};
