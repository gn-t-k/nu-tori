import { describe, expect, test } from "vitest";
import { composeDailyLimitAnswer, composeMonthlyLimitAnswer } from "./index";

describe("上限に届いたときの返事", () => {
  test("届くまでは、返事を作らないこと", () => {
    expect([
      composeDailyLimitAnswer(notReached, now),
      composeMonthlyLimitAnswer(notReached, now),
    ]).toEqual([undefined, undefined]);
  });

  test("1日の上限は、日本の次の日の始まりまで待たせること", () => {
    expect(composeDailyLimitAnswer(reached, now)).toEqual({
      answer: "failed",
      reason: "daily_limit",
      retryAfterSeconds: 3600,
    });
  });

  test("月の上限は、日本の次の月の始まりまで待たせること", () => {
    expect(composeMonthlyLimitAnswer(reached, now)).toEqual({
      answer: "failed",
      reason: "monthly_limit",
      retryAfterSeconds: 3600,
    });
    expect(composeMonthlyLimitAnswer(reached, new Date("2040-02-01T00:00:00+09:00"))).toMatchObject(
      { retryAfterSeconds: 29 * 86_400 },
    );
  });
});

const notReached = { spent: 9.9, limit: 10 };
const reached = { spent: 10, limit: 10 };
const now = new Date("2040-12-31T23:00:00+09:00");
