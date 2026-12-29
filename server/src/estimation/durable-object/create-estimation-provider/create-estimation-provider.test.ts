import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { WrittenMealsRequest } from "../../domain/estimation-provider";
import { createEstimationProvider } from "./create-estimation-provider";
import { replyWithText } from "./testing/reply-with-text";

const writtenMeal: WrittenMealsRequest = {
  body: "見本屋の見本丼",
  sentAt: { localDateTime: "2026-10-10T12:30", dayOfWeek: "saturday" },
  personalNotes: [],
};

describe("外食サーバーを使うかの切り替え", () => {
  let fetchSpy: MockInstance<typeof fetch>;
  beforeEach(() => {
    fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => replyWithText(JSON.stringify({ meals: [] })));
  });

  const readRequestedBody = async (usesEatingOut: Env["USES_EATING_OUT"]) => {
    await createEstimationProvider(
      { ...env, USES_EATING_OUT: usesEatingOut },
      "account-1",
    ).identifyWrittenMeals(writtenMeal, new AbortController().signal);
    return new Response(fetchSpy.mock.calls[0]?.[1]?.body).text();
  };

  test("入れてあれば、提供元に店の品を聞くこと", async () => {
    expect(await readRequestedBody("true")).toContain("shopItem");
  });

  test("切ってあれば、提供元に店の品を聞かないこと", async () => {
    expect(await readRequestedBody("false")).not.toContain("shopItem");
  });
});
