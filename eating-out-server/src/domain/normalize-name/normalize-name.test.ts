import { describe, expect, test } from "vitest";
import { normalizeName } from "./index";

describe("名前の字のそろえ方", () => {
  test("全角と半角、大文字と小文字、空白の違いをそろえること", () => {
    expect(normalizeName("Ｔｅｓｔ　食堂 ")).toBe(normalizeName("test食堂"));
  });

  test("部首の文字を、同じ形の漢字にそろえること", () => {
    expect(normalizeName("\u2EE8とろ\u2EDDパン\u2F2F\u2E9F")).toBe("麦とろ食パン工母");
  });
});
