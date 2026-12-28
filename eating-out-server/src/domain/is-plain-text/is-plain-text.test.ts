import { describe, expect, test } from "vitest";
import { isPlainText } from "./index";

describe("使う側に返してよい文字", () => {
  test("点や記号の入った品名を受けること", () => {
    const names = [
      "Mr.テストのカレー",
      "見本丼（大盛）",
      "No.1 セット",
      "100%ジュース",
      "J.Co サンド",
    ];
    expect(names.filter((name) => !isPlainText(name, 80))).toEqual([]);
  });

  test("経路の無いドメインだけの URL も断ること", () => {
    const names = [
      "詳しくは test.example へ",
      "見本丼 test.co.jp",
      "ｔｅｓｔ．ｃｏｍ",
      "https://test",
    ];
    expect(names.filter((name) => isPlainText(name, 80))).toEqual([]);
  });

  test("上限ちょうどの長さを受け、1字でも超えたら断ること", () => {
    expect([isPlainText("𠮟".repeat(80), 80), isPlainText("あ".repeat(81), 80)]).toEqual([
      true,
      false,
    ]);
  });
});
