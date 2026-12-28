import { describe, expect, test } from "vitest";
import { composeAnswerFromLookups, type LookupOutcome } from "./index";

describe("前の見分けの記録からの返事", () => {
  test("1回だけ切れた見分けは、続いた失敗に数えず、数え直しもしないこと", () => {
    expect(compose(["source_error", "interrupted", "source_error"])).toEqual(failedFor(2));
  });

  test("続けて切れた見分けは、2回目から失敗に数えること", () => {
    expect([
      compose(["interrupted"]),
      compose(["interrupted", "source_error"], "2026-10-09"),
      compose(["interrupted", "interrupted"]),
      compose(["interrupted", "interrupted", "interrupted"]),
    ]).toEqual([undefined, undefined, failedFor(1), failedFor(2)]);
  });

  test("別の理由が挟まれば、続いた失敗を数え直すこと", () => {
    expect(compose(["source_error", "unknown_shop", "source_error"])).toEqual(failedFor(1));
  });
});

type MissReason = Extract<LookupOutcome, { result: "missed" }>["reason"];

const compose = (reasonsNewestFirst: MissReason[], today = "2026-10-08") =>
  composeAnswerFromLookups(
    reasonsNewestFirst.map((reason) => ({
      result: "missed",
      reason,
      missedAt: new Date("2026-10-08"),
    })),
    new Date(today),
  );

const failedFor = (days: number) => ({
  answer: "failed",
  reason: "source_error",
  retryAfterSeconds: days * 86_400,
});
