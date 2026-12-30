import { describe, expect, test } from "vitest";
import { parseWeightInput, stepWeight } from "./parse-weight-input";

describe("打った体重を読む", () => {
  test("半角と全角の数字、句読点やカンマの小数点、単位の付いた数を読むこと", () => {
    expect([
      parseWeightInput("60.5"),
      parseWeightInput("６０．５"),
      parseWeightInput("６０。５"),
      parseWeightInput("60,5"),
      parseWeightInput(" 60.5 kg "),
      parseWeightInput("60."),
    ]).toEqual([60.5, 60.5, 60.5, 60.5, 60.5, 60]);
  });

  test("0.1 kg の刻みに丸めること", () => {
    expect(parseWeightInput("60.46")).toBe(60.5);
  });

  test("数でないものと、受け付ける範囲の外を読まないこと", () => {
    expect([
      parseWeightInput(""),
      parseWeightInput("六十"),
      parseWeightInput("6.0.5"),
      parseWeightInput("-60"),
      parseWeightInput("19.9"),
      parseWeightInput("300.1"),
    ]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
  });
});

describe("0.1 kg ずつ動かす", () => {
  test("浮動小数の端数を出さないこと", () => {
    expect([stepWeight(60.2, 1), stepWeight(60.3, -1)]).toEqual([60.3, 60.2]);
  });

  test("受け付ける範囲の端で止まること", () => {
    expect([stepWeight(300, 1), stepWeight(20, -1)]).toEqual([300, 20]);
  });
});
