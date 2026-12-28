import { describe, expect, test } from "vitest";
import { isShopName } from "./index";

describe("店の名前の形", () => {
  test("記号や点の入った名前と、40字ちょうどの名前を受けること", () => {
    const names = ["テスト食堂", "Mr.テスト", "Mr.Test", "M's テスト&カフェ", "あ".repeat(40)];
    expect(names.filter((name) => !isShopName(name))).toEqual([]);
  });

  test("空の名前と、40字を超える名前を断ること", () => {
    expect(["", "　", "あ".repeat(41)].filter((name) => isShopName(name))).toEqual([]);
  });

  test("URL を断ること（全角、http の無い形を含む）", () => {
    const names = [
      "https://test.example",
      "ｈｔｔｐｓ：／／test",
      "www.test.example",
      "見本亭 test.example/n",
    ];
    expect(names.filter((name) => isShopName(name))).toEqual([]);
  });

  test("改行と見えない文字を断ること", () => {
    const names = ["見本\n亭", "見本\u2028亭", "見本\u0085亭", "見本\u200b亭", "\u202e見本亭"];
    expect(names.filter((name) => isShopName(name))).toEqual([]);
  });
});
