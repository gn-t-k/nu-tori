import { describe, expect, test } from "vitest";
import { summarizeUnconfirmedChecks, type UnconfirmedCheck } from "./index";

describe("確かめられなかった記録のまとめ", () => {
  test("取れない・読めない・切れたが混ざっても、続けた失敗として間隔を倍にすること", () => {
    expect(
      summarize("unreadable", "robots_unreachable", "interrupted", "source_error"),
    ).toMatchObject({ latestReason: "unreadable", retryAfterSeconds: 4 * day });
  });

  test("断られたあとに表まで取れたら、値を返せること", () => {
    const refusals = [
      summarize("robots_disallowed"),
      summarize("source_error", "robots_disallowed"),
      summarize("interrupted", "robots_disallowed"),
      summarize("unofficial_redirect", "robots_disallowed"),
      summarize("content_changed", "robots_disallowed"),
      summarize("unreadable", "robots_disallowed"),
    ].map(({ isRefusedByRobots }) => isRefusedByRobots);
    expect(refusals).toEqual([true, true, true, true, false, false]);
  });

  test("登録の表が検査に落ちただけなら、待たずに確かめ直せること", () => {
    expect(summarize("value_rejected", "source_error")).toMatchObject({ retryAfterSeconds: 0 });
  });
});

const day = 86_400;
const now = new Date("2040-10-08T00:00:00Z");

const summarize = (...newestFirst: UnconfirmedCheck["reason"][]) =>
  summarizeUnconfirmedChecks(
    newestFirst.map((reason) => ({ reason, failedAt: now })),
    now,
  );
