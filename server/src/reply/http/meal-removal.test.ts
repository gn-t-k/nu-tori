import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { generateRecordId, type RecordId, recordIdSchema } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { createUsualDishMealWrite } from "../../meal/http/testing/create-usual-dish-meal-write";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import type { ReplyContext } from "../domain/reply-context";
import { mockCreateConversationProviderOk } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";

describe("食べていない食事を伝えられて、返事と一緒に消す", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let estimatedMeal: Awaited<ReturnType<typeof recordEstimatedMeal>>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const tomorrow = new Date(Date.now() + 86_400_000);
    clock = useFakeClock(
      Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate() + 1, 3),
    );
    estimatedMeal = await recordEstimatedMeal(accountId, sessionToken);
    clock.advance(60_000);
  });

  const pullRecordsOf = async (kind: string) =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
      .filter((change) => change.kind === kind)
      .map(({ record }) => record);

  const send = async (
    text: string,
    reply: {
      body: string;
      mealIds?: readonly RecordId[];
      removes?: RecordId;
      beforeAnswering?: () => Promise<unknown>;
    },
  ) => {
    mockCreateConversationProviderOk({
      classification: "conversation",
      reply: async (context) => {
        await reply.beforeAnswering?.();
        return {
          body: reply.body,
          mealIds: reply.mealIds ?? [],
          corrections: listDishRemovals(context, reply.removes),
        };
      },
    });
    await pushSyncWrites(sessionToken, {
      writes: [
        { ...createSentTextWrite({ sentText: { body: text } }), showsMealCorrections: true },
      ],
    });
    await runEstimationAlarm(accountId);
    clock.advance(60_000);
  };

  const pullMealIds = async () => (await pullRecordsOf("meal")).map(({ id }) => id);

  describe("写して記録した食事のとき", () => {
    let copiedMealId: RecordId;
    beforeEach(async () => {
      copiedMealId = generateRecordId();
      await pushSyncWrites(sessionToken, {
        writes: [
          createUsualDishMealWrite(
            [
              {
                dishId: estimatedMeal.dishId("緑茶"),
                ingredientIds: [estimatedMeal.ingredientId("緑茶")],
              },
            ],
            { meal: { id: copiedMealId } },
          ),
        ],
      });
      clock.advance(60_000);
    });

    test("確かめずに、その食事だけを消すこと", async () => {
      await send("いや、食べてないよ", {
        body: "緑茶の記録を消しました。",
        mealIds: [copiedMealId],
        removes: copiedMealId,
      });

      expect(await pullMealIds()).toEqual([estimatedMeal.mealId]);
      expect(await pullRecordsOf("ai_utterance")).toMatchObject([
        { body: "緑茶の記録を消しました。", mealIds: [], mealCorrections: [] },
      ]);
    });

    test("返事を作るあいだにその食事が変わったら、消さず、返事も残さないこと", async () => {
      await send("いや、食べてないよ", {
        body: "緑茶の記録を消しました。",
        removes: copiedMealId,
        beforeAnswering: async () => {
          const dish = (await pullRecordsOf("dish")).find(({ mealId }) => mealId === copiedMealId);
          await pushSyncWrites(sessionToken, {
            writes: [updateDishWrite(String(dish?.["id"]), { name: "麦茶" })],
          });
        },
      });

      expect(await pullMealIds()).toContain(copiedMealId);
      expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    });
  });

  describe("推定した食事のとき", () => {
    let mealId: RecordId;
    beforeEach(() => {
      mealId = recordIdSchema.parse(estimatedMeal.mealId);
    });

    const askToRemove = () =>
      send("お昼、食べてないよ", {
        body: "12:00 の親子丼と緑茶の記録を消していいですか？",
        mealIds: [mealId],
      });

    const remove = () =>
      send("はい", { body: "親子丼と緑茶の記録を消しました。", removes: mealId });

    test("確かめずに消す答えなら、消さず、返事も残さないこと", async () => {
      await remove();

      expect(await pullMealIds()).toEqual([mealId]);
      expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    });

    test("消していいか尋ねたあとなら、消すこと", async () => {
      await askToRemove();
      expect(await pullMealIds()).toEqual([mealId]);
      await remove();

      expect(await pullMealIds()).toEqual([]);
      expect(await pullRecordsOf("dish")).toEqual([]);
      expect((await pullRecordsOf("ai_utterance")).map(({ body }) => body)).toEqual([
        "12:00 の親子丼と緑茶の記録を消していいですか？",
        "親子丼と緑茶の記録を消しました。",
      ]);
    });
  });
});

const listDishRemovals = (
  { structuredValues: { correctableMeals = [] } }: ReplyContext,
  removedMealId: RecordId | undefined,
) =>
  correctableMeals
    .filter(({ mealId }) => mealId === removedMealId)
    .flatMap(({ dishes }) =>
      dishes.map(({ number, name }) => ({ number, name, change: "remove" as const })),
    );
