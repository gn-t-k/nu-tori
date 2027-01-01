import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { LlmCallError } from "../../domain/llm-call-error";
import { generateRecordId, recordIdSchema } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { readIdentifyDishesRequests } from "../../estimation/http/testing/read-identify-dishes-requests";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { fetchMealPhoto } from "../../http/meal-photo-routes/testing/fetch-meal-photo";
import { putMealPhoto } from "../../http/meal-photo-routes/testing/put-meal-photo";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import type { ConversationProvider } from "../../reply/domain/conversation-provider";
import type { ReplyContext } from "../../reply/domain/reply-context";
import {
  mockCreateConversationProviderError,
  mockCreateConversationProviderOk,
} from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { readGenerateReplyContexts } from "../../reply/http/testing/read-generate-reply-contexts";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { placeFreeTrialLastDay } from "../../subscription-status/http/testing/place-free-trial-last-day";

const recordPhotosAsMealWrite = (sentTextId: string) => ({
  id: generateRecordId(),
  type: "record_photo_conversation_as_meal" as const,
  sentTextId,
});

const createPhotoMeal = (sentText?: { id: string; body: string }, eatenMinutesAgo = 30) => {
  const photoId = generateRecordId();
  return {
    photoId,
    write: createMealWrite({
      meal: { photos: [{ id: photoId }], eatenAt: Date.now() - eatenMinutesAgo * 60_000 },
      ...(sentText === undefined ? {} : { sentText }),
      showsPhotoConversations: true,
    }),
  };
};

const readClassifyPhotosRequests = (
  conversation: ReturnType<typeof mockCreateConversationProviderOk>,
): Parameters<ConversationProvider["classifyPhotos"]>[0][] =>
  conversation.mock.results
    .slice(-1)
    .flatMap(({ value }) =>
      value === undefined
        ? []
        : vi
            .mocked<ConversationProvider["classifyPhotos"]>(value.classifyPhotos)
            .mock.calls.map(([request]) => request),
    );

describe("写真を会話か食事かに読み分ける", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let estimation: ReturnType<typeof mockCreateEstimationProviderOk>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    estimation = mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
  });

  const push = async (write: Parameters<typeof pushSyncWrites>[1]["writes"][number]) =>
    (await (await pushSyncWrites(sessionToken, { writes: [write] })).json<PushResults>()).results[0]
      ?.result;

  const pullRecordsOf = async (kind: string) =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
      .filter((change) => change.kind === kind)
      .map(({ record }) => record);

  const deliverPhoto = async (photoId: string) => {
    await putMealPhoto(sessionToken, photoId);
    await runEstimationAlarm(accountId);
  };

  const sendPhoto = async (body?: string) => {
    const sentTextId = generateRecordId();
    const { photoId, write } = createPhotoMeal(
      body === undefined ? undefined : { id: sentTextId, body },
    );
    await push(write);
    await deliverPhoto(photoId);
    return { photoId, write, sentTextId };
  };

  const readOutcome = async () => ({
    mealStatuses: (await pullRecordsOf("meal_estimation_status")).map(({ status }) => status),
    classifications: (await pullRecordsOf("sent_text_status")).map(
      ({ classification }) => classification,
    ),
    replyCount: (await pullRecordsOf("ai_utterance")).length,
  });

  describe("文を添えた写真を会話と読み分けたとき", () => {
    let conversation: ReturnType<typeof mockCreateConversationProviderOk>;
    let sent: Awaited<ReturnType<typeof sendPhoto>>;
    beforeEach(async () => {
      conversation = mockCreateConversationProviderOk({ photoClassification: "conversation" });
      sent = await sendPhoto("どれがいいかな？");
    });

    test("食事が消え、送った文章に写真が付き、返事が届くこと", async () => {
      expect({
        meals: await pullRecordsOf("meal"),
        deletionCount: (await pullRecordsOf("meal_deletion")).length,
        texts: await pullRecordsOf("sent_text"),
        outcome: await readOutcome(),
      }).toEqual({
        meals: [],
        deletionCount: 1,
        texts: [
          expect.objectContaining({
            id: sent.sentTextId,
            body: "どれがいいかな？",
            photos: [{ id: sent.photoId }],
          }),
        ],
        outcome: { mealStatuses: [], classifications: ["conversation"], replyCount: 1 },
      });
    });

    test("推定しないこと", () => {
      expect(readIdentifyDishesRequests(estimation)).toEqual([]);
    });

    test("返事を作る AI に、写真の付いた発言を渡すこと", () => {
      expect(
        readGenerateReplyContexts(conversation).map(({ newUtterance }) => newUtterance),
      ).toEqual([expect.objectContaining({ body: "どれがいいかな？", photoIds: [sent.photoId] })]);
    });

    describe("同じ食事の作る書き込みがもう一度届き、30日たったとき", () => {
      let result: string | undefined;
      beforeEach(async () => {
        result = await push({ ...sent.write, id: generateRecordId() });
        clock.advance(31 * 86_400_000);
        await runEstimationAlarm(accountId);
      });

      test("食事を作らず、会話の写真を残すこと", async () => {
        expect({
          result,
          meals: await pullRecordsOf("meal"),
          photoStatus: (await fetchMealPhoto(sessionToken, sent.photoId)).status,
        }).toEqual({ result: "ignored_tombstone", meals: [], photoStatus: 200 });
      });
    });

    describe("次の発言の返事で、AI が前の写真を見たとき", () => {
      let viewedCount: number;
      let window: ReplyContext["window"];
      beforeEach(async () => {
        mockCreateConversationProviderOk({
          classification: "conversation",
          reply: async (context, lookups) => {
            window = context.window.filter(({ type }) => type === "user_utterance");
            viewedCount = (
              await lookups.viewPhotos({
                photoIds: [recordIdSchema.parse(sent.photoId), generateRecordId()],
                mealEatenAts: [],
              })
            ).length;
            return { body: "もっと軽い品もあります。", mealIds: [] };
          },
        });
        clock.advance(60_000);
        await push(createSentTextWrite({ sentText: { body: "もっと軽いのは？" } }));
        await runEstimationAlarm(accountId);
      });

      test("前の発言に写真の ID があり、残っている写真だけが届くこと", () => {
        expect({ viewedCount, window }).toEqual({
          viewedCount: 1,
          window: [expect.objectContaining({ photoIds: [sent.photoId] })],
        });
      });
    });

    describe("その写真を食事として記録したとき", () => {
      beforeEach(async () => {
        clock.advance(60_000);
        await push(recordPhotosAsMealWrite(sent.sentTextId));
        await runEstimationAlarm(accountId);
      });

      test("元の時刻と入口で、同じ写真と文の食事ができること", async () => {
        expect(await pullRecordsOf("meal")).toEqual([
          expect.objectContaining({
            eatenAt: sent.write.meal["eatenAt"],
            entryMethod: "captured",
            photos: [{ id: sent.photoId }],
            sentTextId: sent.sentTextId,
          }),
        ]);
      });

      test("読み分けずに推定し、会話と返事は残ること", async () => {
        expect(await readOutcome()).toEqual({
          mealStatuses: ["estimated"],
          classifications: ["conversation"],
          replyCount: 1,
        });
      });

      test("もう一度記録しても、食事は増えないこと", async () => {
        await push(recordPhotosAsMealWrite(sent.sentTextId));

        expect(await pullRecordsOf("meal")).toHaveLength(1);
      });

      describe("その食事を消したとき", () => {
        beforeEach(async () => {
          const [meal] = await pullRecordsOf("meal");
          await push(deleteMealWrite(String(meal?.["id"])));
          await runEstimationAlarm(accountId);
        });

        test("会話の写真は残ること", async () => {
          expect((await fetchMealPhoto(sessionToken, sent.photoId)).status).toBe(200);
        });

        test("また食事として記録できること", async () => {
          await push(recordPhotosAsMealWrite(sent.sentTextId));

          expect(await pullRecordsOf("meal")).toHaveLength(1);
        });
      });
    });
  });

  describe("写真だけを会話と読み分けたとき", () => {
    let sent: Awaited<ReturnType<typeof sendPhoto>>;
    beforeEach(async () => {
      mockCreateConversationProviderOk({ photoClassification: "conversation" });
      sent = await sendPhoto();
    });

    test("本文の空の送った文章に写真が付くこと", async () => {
      expect(await pullRecordsOf("sent_text")).toEqual([
        {
          id: expect.any(String),
          body: "",
          sentAt: sent.write.meal["sentAt"],
          timeZone: "Asia/Tokyo",
          photos: [{ id: sent.photoId }],
        },
      ]);
    });

    test("返事が届くこと", async () => {
      expect((await readOutcome()).replyCount).toBe(1);
    });

    test("食事として記録すると、文の付かない食事ができること", async () => {
      const [text] = await pullRecordsOf("sent_text");
      await push(recordPhotosAsMealWrite(String(text?.["id"])));

      expect((await pullRecordsOf("meal")).map(({ sentTextId }) => sentTextId)).toEqual([
        undefined,
      ]);
    });
  });

  describe("食事と読み分けたとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderOk({ photoClassification: "meal" });
      await sendPhoto("おいしかった");
    });

    test("食事のまま推定し、返事を作らないこと", async () => {
      expect(await readOutcome()).toEqual(estimatedAsMeal);
    });
  });

  describe("決めかねたとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderOk({ photoClassification: "unsure" });
      await sendPhoto("おいしかった");
    });

    test("食事のまま推定し、返事を作らないこと", async () => {
      expect(await readOutcome()).toEqual(estimatedAsMeal);
    });
  });

  describe("読み分けに失敗したとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderError({
        failingCall: "classify_photos",
        error: new LlmCallError({ errorType: "overloaded_error" }),
      });
      await sendPhoto("おいしかった");
    });

    test("食事のまま推定し、返事を作らないこと", async () => {
      expect(await readOutcome()).toEqual(estimatedAsMeal);
    });
  });

  describe("受け取った写真が置き場に無いとき", () => {
    let conversation: ReturnType<typeof mockCreateConversationProviderOk>;
    beforeEach(async () => {
      conversation = mockCreateConversationProviderOk({ photoClassification: "conversation" });
      const { photoId, write } = createPhotoMeal();
      await push(write);
      await putMealPhoto(sessionToken, photoId);
      await env.PHOTOS.delete(`${accountId}/meal-photos/${photoId}`);
      await runEstimationAlarm(accountId).catch(() => {});
    });

    test("写真を見ずに会話と決めず、食事として残すこと", async () => {
      expect(await pullRecordsOf("meal")).toHaveLength(1);
      expect(readClassifyPhotosRequests(conversation)).toEqual([]);
    });
  });

  describe("読み分けを待つ印が残ったまま、推定が済んでいたとき", () => {
    beforeEach(async () => {
      const { mealId } = await recordEstimatedMeal(accountId, sessionToken);
      mockCreateConversationProviderOk({ photoClassification: "conversation" });
      await readRows(
        accountId,
        `INSERT INTO unclassified_photo_meals (meal_id) VALUES ('${mealId}')`,
      );
      await sendPhoto();
    });

    test("推定した食事を残し、ほかの写真の読み分けも進むこと", async () => {
      expect(await readOutcome()).toEqual({
        mealStatuses: ["estimated"],
        classifications: ["conversation"],
        replyCount: 1,
      });
    });
  });

  describe("写真の会話への返事が、前の食事の料理を消すとき", () => {
    beforeEach(async () => {
      await recordEstimatedMeal(accountId, sessionToken);
      mockCreateConversationProviderOk({
        photoClassification: "conversation",
        reply: ({ structuredValues: { correctableMeals = [] } }) => ({
          body: "緑茶の記録を消しました。",
          mealIds: [],
          corrections: correctableMeals
            .flatMap(({ dishes }) => dishes)
            .filter(({ name }) => name === "緑茶")
            .map(({ number, name }) => ({ number, name, change: "remove" })),
        }),
      });
    });

    test("文を添えた写真でも、返事と一緒に直すこと", async () => {
      await sendPhoto("緑茶は飲んでないよ");

      expect({
        dishes: (await pullRecordsOf("dish")).map(({ name }) => name),
        replyCount: (await readOutcome()).replyCount,
      }).toEqual({ dishes: ["親子丼"], replyCount: 1 });
    });

    test("写真だけでも、返事と一緒に直すこと", async () => {
      await sendPhoto();

      expect({
        dishes: (await pullRecordsOf("dish")).map(({ name }) => name),
        replyCount: (await readOutcome()).replyCount,
      }).toEqual({ dishes: ["親子丼"], replyCount: 1 });
    });
  });

  describe("写真の会話を見せられない版から食事が届いたとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderOk({ photoClassification: "conversation" });
      const { photoId, write } = createPhotoMeal();
      await push({ ...write, showsPhotoConversations: undefined });
      await deliverPhoto(photoId);
    });

    test("読み分けずに推定すること", async () => {
      expect((await readOutcome()).mealStatuses).toEqual(["estimated"]);
    });
  });

  describe("サブスクリプションが切れているとき", () => {
    beforeEach(async () => {
      mockCreateConversationProviderOk({ photoClassification: "conversation" });
      await placeFreeTrialLastDay(accountId, "2026-01-01");
      await sendPhoto("どれがいいかな？");
    });

    test("読み分けずに食事として預かること", async () => {
      expect(await pullRecordsOf("meal")).toHaveLength(1);
    });
  });

  describe("1つの文を添えた写真が2つの食事に分かれ、1つ目の食事の写真だけが届いたとき", () => {
    let conversation: ReturnType<typeof mockCreateConversationProviderOk>;
    let first: ReturnType<typeof createPhotoMeal>;
    let second: ReturnType<typeof createPhotoMeal>;
    beforeEach(async () => {
      const text = { id: generateRecordId(), body: "どっちの店がいい？" };
      first = createPhotoMeal(text, 90);
      second = createPhotoMeal(text, 10);
      conversation = mockCreateConversationProviderOk({ photoClassification: "conversation" });
      await push(first.write);
      await push(second.write);
      await deliverPhoto(first.photoId);
    });

    test("まだ読み分けないこと", async () => {
      expect(readClassifyPhotosRequests(conversation)).toEqual([]);
      expect(await pullRecordsOf("meal")).toHaveLength(2);
    });

    test("2つ目の写真も届くと、まとめて1回で読み分け、1つの発言に全部の写真を付けること", async () => {
      await deliverPhoto(second.photoId);

      expect({
        photoCounts: readClassifyPhotosRequests(conversation).map(({ photos }) => photos.length),
        photos: (await pullRecordsOf("sent_text")).map(({ photos }) => photos),
        outcome: await readOutcome(),
      }).toEqual({
        photoCounts: [2],
        photos: [[{ id: first.photoId }, { id: second.photoId }]],
        outcome: { mealStatuses: [], classifications: ["conversation"], replyCount: 1 },
      });
    });

    test("2つ目の写真が届かないまま30日を過ぎると、届いたほうを食事として推定の予定に入れること", async () => {
      clock.advance(31 * 86_400_000);
      await runEstimationAlarm(accountId);
      await runEstimationAlarm(accountId);

      expect(await readRows(accountId, "SELECT meal_id FROM meal_estimation_schedules")).toEqual([
        { meal_id: first.write.meal["id"] },
      ]);
    });
  });

  describe("会話と読み分けたあとに、同じ文を添えた残りの食事が届いたとき", () => {
    let first: ReturnType<typeof createPhotoMeal>;
    let second: ReturnType<typeof createPhotoMeal>;
    beforeEach(async () => {
      const text = { id: generateRecordId(), body: "どっちの店がいい？" };
      first = createPhotoMeal(text, 90);
      second = createPhotoMeal(text, 10);
      mockCreateConversationProviderOk({ photoClassification: "conversation" });
      await push(first.write);
      await deliverPhoto(first.photoId);
      await push(second.write);
      await deliverPhoto(second.photoId);
    });

    test("同じ発言の写真になること", async () => {
      expect({
        meals: await pullRecordsOf("meal"),
        photos: (await pullRecordsOf("sent_text")).map(({ photos }) => photos),
      }).toEqual({
        meals: [],
        photos: [[{ id: first.photoId }, { id: second.photoId }]],
      });
    });
  });

  describe("写真の付かない会話の文章に、食事として記録する書き込みを送ったとき", () => {
    let result: string | undefined;
    beforeEach(async () => {
      mockCreateConversationProviderOk({ classification: "conversation" });
      const write = createSentTextWrite();
      await push(write);
      result = await push(recordPhotosAsMealWrite(String(write.sentText["id"])));
    });

    test("受け付けないこと", () => {
      expect(result).toBe("rejected");
    });
  });
});

const estimatedAsMeal = {
  mealStatuses: ["estimated"],
  classifications: ["meal"],
  replyCount: 0,
};
