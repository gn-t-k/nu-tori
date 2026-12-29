import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { generateRecordId } from "../../domain/record-id";
import { durableObjectTables } from "../../durable-object/durable-object-tables";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { durableObjectFactory } from "../../durable-object/testing/durable-object-factory";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { putMealPhoto } from "../../http/meal-photo-routes/testing/put-meal-photo";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { mockCreateMealFeedbackProviderOk } from "../../meal-feedback/durable-object/create-meal-feedback-provider/create-meal-feedback-provider.mock";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import type { ReplyContextDaySituation } from "../../reply/domain/reply-context";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { readGenerateReplyContexts } from "../../reply/http/testing/read-generate-reply-contexts";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";

describe("朝と昼の食事を記録して、すぐに会話で尋ねたとき", () => {
  let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
  let replySpy: ReturnType<typeof mockCreateConversationProviderOk>;
  let expected: ReplyContextDaySituation;
  beforeEach(async () => {
    expected = {
      unrecordedSlots: [],
      dayTotal: { energyKcal: 1300, protein: 50, fat: 60, carbohydrate: 140 },
      guide: { energyKcal: 1700, protein: 100, fat: 50, carbohydrate: 210 },
      upcoming: {
        slots: ["夜"],
        energy: { usualKcal: 595, allowance: "less_than_usual" },
        usualDishes: [],
      },
    };

    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk({
      identifiedDishes: {
        dishes: [
          {
            name: "カツサンド",
            quantity: 1,
            unit: "個",
            ingredients: [
              {
                name: "カツサンド",
                quantity: 100,
                unit: "g",
                edibleGrams: 100,
                foodCompositionQuery: "カツサンド",
                nutritionLabel: {
                  basisGrams: 100,
                  basisGramsEstimated: false,
                  nutrients: { energy_kcal: 650, protein_g: 25, fat_g: 30, carbohydrate_g: 70 },
                },
              },
            ],
          },
        ],
      },
    });
    writeFeedback = mockCreateMealFeedbackProviderOk();
    replySpy = mockCreateConversationProviderOk({ classification: "conversation" });

    const { accountId, sessionToken } = await signInTestAccount(generateRecordId());
    const today = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 1);
    const lunchAt = Date.parse(`${today}T12:30:00+09:00`);
    const clock = useFakeClock(lunchAt);
    await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
      const goal = await factory.goals.create({ startedOn: today });
      await factory.dailyGuides.create({
        goalId: goal.id,
        effectiveOn: today,
        energyKcal: 1700,
        proteinG: 100,
        fatG: 50,
        carbohydrateG: 210,
      });
    });
    for (const eatenAt of [Date.parse(`${today}T07:30:00+09:00`), lunchAt]) {
      const photoId = generateRecordId();
      await pushSyncWrites(sessionToken, {
        writes: [
          createMealWrite({ meal: { eatenAt, sentAt: eatenAt, photos: [{ id: photoId }] } }),
        ],
        clientState: { appVersion: "1.4.0" },
      });
      await putMealPhoto(sessionToken, photoId);
    }
    await runEstimationAlarm(accountId);
    clock.advance(60_000);
    await pushSyncWrites(sessionToken, {
      writes: [createSentTextWrite({ sentText: { body: "夜は何を食べたらいい？" } })],
      clientState: { appVersion: "1.4.0" },
    });
    await runEstimationAlarm(accountId);
  });

  test("食後のひとことと会話の返事に、同じ判断を渡すこと", () => {
    expect(writeFeedback.mock.lastCall?.[0]).toMatchObject(expected);
    expect(
      readGenerateReplyContexts(replySpy).map(
        ({ structuredValues }) => structuredValues.daySituation,
      ),
    ).toEqual([expected]);
  });
});
