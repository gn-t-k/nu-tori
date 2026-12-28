import { describe, expect, test } from "vitest";
import { findAlarmingRecheck } from "./find-alarming-recheck";

describe("確かめ直しの失敗が多い日の見つけ方", () => {
  test("5回に足りなければ、全部が失敗でも知らせないこと", () => {
    expect(find("xxxx")).toBeUndefined();
  });

  test("半分に足りなければ知らせず、ちょうど半分なら知らせること", () => {
    expect([find("xoxoo"), find("oooxxx")]).toEqual([undefined, 5]);
  });

  test("いったん知らせたあとは、減ってまた増えても、初めの回だけを指すこと", () => {
    expect([find("xxxxx"), find("xxxxxxx"), find("xxxxxooooooxxxxxx")]).toEqual([4, 4, 4]);
  });

  test("成功で5回めになったときでなく、次に失敗したときに知らせること", () => {
    expect([find("xxxxo"), find("xxxxox")]).toEqual([undefined, 5]);
  });
});

const find = (marks: string): number | undefined =>
  findAlarmingRecheck(
    marks.split("").map((mark, checkId) => ({ checkId, isFailure: mark === "x" })),
  )?.checkId;
