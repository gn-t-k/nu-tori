import { describe, expect, test } from "vitest";
import { toSourceLines } from "./index";

describe("文字のかたまりを行にすること", () => {
  test("1文字ずつ、または数字の途中で分かれた文字を、1つのセルにつなぐこと", () => {
    expect(listCellTexts(["見", "本", "丼", " ", "65", "0"])).toEqual([["見本丼", "650"]]);
  });

  test("間のあいた文字を、別のセルのままにすること", () => {
    expect(listCellTexts(["見本丼", " ", "650", " ", "11.2"])).toEqual([["見本丼", "650", "11.2"]]);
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
