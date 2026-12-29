import { describe, expect, test } from "vitest";
import { normalizeUnits } from "./index";

describe("単位の字のそろえ方", () => {
  test("1文字の単位を、英字の単位にそろえること", () => {
    expect(["㎎", "㎍", "㎉", "㌘", "㍉㌘", "㌔㌍", "ｇ", "µg"].map(normalizeUnits)).toEqual([
      "mg",
      "μg",
      "kcal",
      "g",
      "mg",
      "kcal",
      "g",
      "μg",
    ]);
  });

  test("片仮名の言葉を書き換えないこと", () => {
    expect(normalizeUnits("プログラム")).toBe("プログラム");
  });
});
