import { describe, expect, test } from "vitest";
import type { FailureReason } from "../failure-reason";
import { composeAnswerWithoutMenu } from "./index";

describe("表が無い店への返事の、聞き直すまでの日数", () => {
  test("source_error は、続くたびに倍にし、30日で止めること", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map((count) => findDays(repeat("source_error", count)))).toEqual([
      1, 2, 4, 8, 16, 30, 30,
    ]);
  });

  test("公表が無い店は、1日、30日、60日、120日、そのあと180日ごとにすること", () => {
    expect([1, 2, 3, 4, 5, 6].map((count) => findDays(repeat("not_published", count)))).toEqual([
      1, 30, 60, 120, 180, 180,
    ]);
  });

  test("not_published と unreadable は、続いた回数を合わせて数えること", () => {
    expect(findDays(["unreadable", "not_published", "unreadable"])).toBe(60);
  });

  test("別の理由が挟まれば、数え直すこと", () => {
    expect(findDays(["source_error", "not_published", "source_error"])).toBe(1);
  });

  test("unverified_site は、いつも30日にすること", () => {
    expect(findDays(repeat("unverified_site", 3))).toBe(30);
  });

  test("value_rejected は、秒で言えないので null にすること", () => {
    expect(compose(["value_rejected"], now)).toEqual({
      answer: "not_found",
      reason: "value_rejected",
      shop: "テスト食堂",
      retryAfterSeconds: null,
    });
  });

  test("聞き直してよい時刻を過ぎていれば 0 にすること", () => {
    expect(compose(["source_error"], new Date("2026-10-20T00:00:00Z"))).toMatchObject({
      retryAfterSeconds: 0,
    });
  });
});

const now = new Date("2026-10-08T00:00:00Z");

const compose = (reasons: FailureReason[], askedAt: Date) =>
  composeAnswerWithoutMenu(
    "テスト食堂",
    reasons.map((reason) => ({ reason, failedAt: now })),
    askedAt,
  );

const findDays = (reasons: FailureReason[]): number =>
  Number(compose(reasons, now).retryAfterSeconds) / 86_400;

const repeat = (reason: FailureReason, count: number): FailureReason[] =>
  Array.from({ length: count }, () => reason);
