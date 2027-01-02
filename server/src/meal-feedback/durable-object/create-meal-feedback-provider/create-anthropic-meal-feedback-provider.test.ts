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
      meal: {
        slot: "昼",
        dishes: [
          {
            name: "親子丼",
            mainIngredients: ["ごはん", "鶏もも肉"],
            nutrition: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
          },
        ],
        total: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
      },
      goalDirection: undefined,
      restResumesOn: undefined,
      earlierMealsToday: [],
      unrecordedSlots: ["朝"],
      recentDaysNewestFirst: [],
      energyOverGuide: undefined,
      dayTotal: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
      guide: undefined,
      upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
      personalNotes: [],
      previousFeedbacksNewestFirst: [],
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

  test("Haiku 5.5 に、アカウント ID のハッシュを添えて、材料を渡すこと", async () => {
    const { requests, written } = writeWith(async () => replyWithText("ひとこと"));
    await written;

    expect(requests.map(({ body }) => body)).toEqual([
      expect.objectContaining({
        model: "claude-haiku-5-5",
        max_tokens: 4096,
        output_config: { effort: "medium" },
        metadata: { user_id: hashOfAccount1 },
        messages: [
          {
            role: "user",
            content: `この人について覚えていること:
- まだ無い

目標: まだ無い
1日の目安: まだ無い

直近7日（新しい順）:
- まだ無い

今日のここまで: カロリー 680 kcal、たんぱく質 30 g、脂質 18 g、炭水化物 94 g
- 昼 親子丼（カロリー 680 kcal、たんぱく質 30 g、脂質 18 g、炭水化物 94 g。材料: ごはん、鶏もも肉）  ←いま記録した食事
- 朝は記録が無い（食べていないとは限らない）

いま記録した食事の量: カロリー 680 kcal、たんぱく質 30 g、脂質 18 g、炭水化物 94 g

このあとの食事: 夜

これまでに送ったひとこと（新しい順）:
- まだ無い`,
          },
        ],
      }),
    ]);
  });

  test("出力の上限で切れた応答は、使ったトークンを添えて読めない応答にすること", async () => {
    const { written } = writeWith(async () =>
      replyWithText("途中まで", {
        stopReason: "max_tokens",
        usage: { input_tokens: 900, output_tokens: 4096 },
      }),
    );

    expect(await written).toBeFailure((error) => {
      expect(error).toMatchObject({
        name: "LlmCallInvalidResponseError",
        usage: { type: "uncached", inputTokens: 900, outputTokens: 4096 },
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
