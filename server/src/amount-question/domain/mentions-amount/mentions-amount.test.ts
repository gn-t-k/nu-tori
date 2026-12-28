import { describe, expect, test } from "vitest";
import { mentionsAmount } from "./mentions-amount";

describe("文に食べた量が書いてあるか", () => {
  test("数と単位があるとき、書いてあるとみなすこと", () => {
    const texts = ["ご飯300g", "ご飯３００ｇ", "食パン2枚", "うどん半玉", "ご飯 1.5合", "一杯だけ"];

    expect(texts.filter(mentionsAmount)).toEqual(texts);
  });

  test("盛りの言い方があるとき、書いてあるとみなすこと", () => {
    const texts = ["牛丼大盛り", "ご飯少なめ", "半分残した"];

    expect(texts.filter(mentionsAmount)).toEqual(texts);
  });

  test("量のない文は、書いてあるとみなさないこと", () => {
    expect(["カレー", "昼に親子丼を食べた", "12時に食べた", ""].filter(mentionsAmount)).toEqual([]);
  });
});
