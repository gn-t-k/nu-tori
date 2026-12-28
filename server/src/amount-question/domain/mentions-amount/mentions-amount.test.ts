import { describe, expect, test } from "vitest";
import { mentionsAmount } from "./mentions-amount";

describe("文に食べた量が書いてあるか", () => {
  test("数と単位があるとき、書いてあるとみなすこと", () => {
    const texts = [
      "ご飯300g",
      "ご飯３００ｇ",
      "ご飯二百グラム",
      "ご飯二〇〇g",
      "食パン2枚",
      "うどん半玉",
      "ご飯 1.5合",
      "ごはん2パック",
      "一杯だけ",
    ];

    expect(texts.filter(mentionsAmount)).toEqual(texts);
  });

  test("盛りの言い方があるとき、書いてあるとみなすこと", () => {
    const texts = ["牛丼大盛り", "ご飯おおもり", "ご飯小もり", "ご飯少なめ", "半分残した"];

    expect(texts.filter(mentionsAmount)).toEqual(texts);
  });

  test("主食の名前に数だけが続くとき、書いてあるとみなすこと", () => {
    const texts = ["ご飯200", "ごはんは150で"];

    expect(texts.filter(mentionsAmount)).toEqual(texts);
  });

  test("量のない文は、書いてあるとみなさないこと", () => {
    expect(
      ["カレー", "昼に親子丼を食べた", "12時に食べた", "ご飯12時", ""].filter(mentionsAmount),
    ).toEqual([]);
  });
});
