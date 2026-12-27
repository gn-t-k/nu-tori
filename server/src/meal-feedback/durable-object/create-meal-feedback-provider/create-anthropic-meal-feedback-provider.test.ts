import { beforeEach, describe, expect, test } from "vitest";
import { replyWithError } from "../../../estimation/durable-object/create-estimation-provider/testing/reply-with-error";
import { replyWithText } from "../../../estimation/durable-object/create-estimation-provider/testing/reply-with-text";
import { stubAnthropicApi } from "../../../estimation/durable-object/create-estimation-provider/testing/stub-anthropic-api";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import { createAnthropicMealFeedbackProvider } from "./create-anthropic-meal-feedback-provider";

const hashOfAccount1 = "07e998012c1137decdf3efbbb1c3ee6d79b015638cbc197bdbcce1875de4faad";

describe("Anthropic の食後のフィードバックの提供元", () => {
  let request: MealFeedbackRequest;
  let signal: AbortSignal;
  beforeEach(() => {
    request = {
      topic: "energy_breakdown",
      facts: ["いまの食事: 親子丼、680 kcal", "次の食事の例: 添えない"],
      recentBodies: [],
      personalNotes: [],
      dishNames: ["親子丼"],
    };
    signal = new AbortController().signal;
  });

  const writeWith = (reply: Parameters<typeof stubAnthropicApi>[0]) => {
    const { client, requests } = stubAnthropicApi(reply);
    return {
      requests,
      written: createAnthropicMealFeedbackProvider(client, "account-1").writeFeedback(
        request,
        signal,
      ),
    };
  };

  test("書いた本文と、使ったトークンを返すこと", async () => {
    const { written } = writeWith(async () =>
      replyWithText("ごはんで半分くらいでした。", {
        usage: { input_tokens: 900, output_tokens: 60 },
      }),
    );

    expect(await written).toBeSuccess((value) => {
      expect(value).toEqual({
        body: "ごはんで半分くらいでした。",
        usage: { type: "uncached", inputTokens: 900, outputTokens: 60 },
      });
    });
  });

  test("Sonnet 5.6 に、アカウント ID のハッシュを添えて、話題と事実を渡すこと", async () => {
    const { requests, written } = writeWith(async () => replyWithText("ひとこと"));
    await written;

    expect(requests.map(({ body }) => body)).toEqual([
      expect.objectContaining({
        model: "claude-sonnet-5-6",
        max_tokens: 2048,
        output_config: { effort: "low" },
        metadata: { user_id: hashOfAccount1 },
        messages: [
          {
            role: "user",
            content:
              "話題: カロリーの出どころ\n\n事実:\n- いまの食事: 親子丼、680 kcal\n- 次の食事の例: 添えない",
          },
        ],
      }),
    ]);
  });

  describe("最近出したひとことがあるとき", () => {
    beforeEach(() => {
      request = { ...request, recentBodies: ["前のひとこと", "その次のひとこと"] };
    });

    test("事実のあとに、同じ言い回しを避けるために渡すこと", async () => {
      const { requests, written } = writeWith(async () => replyWithText("ひとこと"));
      await written;

      expect(requests.map(({ body }) => body)).toEqual([
        expect.objectContaining({
          messages: [
            {
              role: "user",
              content: expect.stringMatching(
                /添えない\n\n最近出したひとこと（同じ言い回しは避ける）:\n- 前のひとこと\n- その次のひとこと$/,
              ),
            },
          ],
        }),
      ]);
    });
  });

  describe("覚えていることがあるとき", () => {
    beforeEach(() => {
      request = { ...request, personalNotes: ["えびは食べられない", "朝はパン"] };
    });

    test("いまの食事の料理の名前と一緒に、最後に渡すこと", async () => {
      const { requests, written } = writeWith(async () => replyWithText("ひとこと"));
      await written;

      expect(requests.map(({ body }) => body)).toEqual([
        expect.objectContaining({
          messages: [
            {
              role: "user",
              content: expect.stringMatching(
                /添えない\n\nいまの食事の料理: 親子丼\n\nこの人の事情や好み:\n- えびは食べられない\n- 朝はパン$/,
              ),
            },
          ],
        }),
      ]);
    });
  });

  test("出力の上限で切れた応答は、使ったトークンを添えて読めない応答にすること", async () => {
    const { written } = writeWith(async () =>
      replyWithText("途中まで", {
        stopReason: "max_tokens",
        usage: { input_tokens: 900, output_tokens: 2048 },
      }),
    );

    expect(await written).toBeFailure((error) => {
      expect(error).toMatchObject({
        name: "LlmCallInvalidResponseError",
        usage: { type: "uncached", inputTokens: 900, outputTokens: 2048 },
      });
    });
  });

  test("提供元のエラーは、種類を添えた失敗にすること", async () => {
    const { written } = writeWith(async () =>
      replyWithError(529, "overloaded_error", "Overloaded"),
    );

    expect(await written).toBeFailure((error) => {
      expect(error).toMatchObject({ name: "LlmCallError", errorType: "overloaded_error" });
    });
  });

  describe("時間の上限を過ぎたとき", () => {
    beforeEach(() => {
      signal = AbortSignal.timeout(1);
    });

    test("時間切れの失敗にすること", async () => {
      const { written } = writeWith(() => new Promise<Response>(() => {}));

      expect(await written).toBeFailure((error) => {
        expect(error.name).toBe("LlmCallTimedOutError");
      });
    });
  });
});
