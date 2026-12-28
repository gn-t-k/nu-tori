import { describe, expect, test } from "vitest";
import { findDates, removeDates } from "./index";

describe("表に書かれた日付", () => {
  test("年と月のある書き方を読むこと", () => {
    const texts = [
      "2026年12月22日 現在",
      "２０２６年 １２月",
      "2026/12/22",
      "2026.2.3版",
      "令和8年4月1日",
      "令和元年5月1日",
    ];
    expect(texts.flatMap(findDates).map(({ lastDay }) => lastDay)).toEqual([
      "2026-12-22",
      "2026-12-31",
      "2026-12-22",
      "2026-02-03",
      "2026-04-01",
      "2019-05-01",
    ]);
  });

  test("年と月だけの日付を、その月の全体とすること", () => {
    expect(findDates("2026年12月")).toEqual([{ firstDay: "2026-12-01", lastDay: "2026-12-31" }]);
  });

  test("暦に無い日、年の無い日、量の数字を、日付と読まないこと", () => {
    const texts = [
      "2026年13月",
      "2026/2/30",
      "12月22日",
      "12026年1月",
      "2026.5  12.3",
      "成分表2020年版",
    ];
    expect(texts.flatMap(findDates)).toEqual([]);
  });

  test("年の無い日付も含めて取り除き、ほかの文字を残すこと", () => {
    expect(removeDates("見本丼 500 2026年12月22日 12月23日更新 2026/12/22")).toBe(
      "見本丼 500  更新 ",
    );
  });
});
