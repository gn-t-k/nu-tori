import { describe, expect, test } from "vitest";
import { parseWrittenRow, type WrittenRow } from "./index";

describe("AI が書いた行の読み取り", () => {
  test("桁の区切りと全角の数字を読み、空の欄を公表なしにすること", () => {
    expect(parse({ kcal: "1,234", protein: "２１.4", size: " 並 " })).toEqual({
      page: 1,
      row: {
        section: null,
        name: "見本丼",
        size: "並",
        kcal: 1234,
        protein: 21.4,
        fat: null,
        carbohydrate: null,
        salt: null,
        others: [],
      },
    });
  });

  test("kcal の無い行と、数字でない値のある行は捨てること", () => {
    expect(
      [{ kcal: "" }, { fat: "約3" }, { salt: "1.2~2.0" }, { kcal: "-5" }, { kcal: "1,2" }].map(
        parse,
      ),
    ).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  test("上の行の品を「〃」で指す行は捨てること", () => {
    expect(parse({ name: "〃 チーズ" })).toBeUndefined();
  });
});

const parse = (written: Partial<WrittenRow>) =>
  parseWrittenRow({
    page: 1,
    section: "",
    name: "見本丼",
    size: "",
    kcal: "620",
    protein: "",
    fat: "",
    carbohydrate: "",
    salt: "",
    ...written,
  });
