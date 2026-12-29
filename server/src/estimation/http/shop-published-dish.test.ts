import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { generateRecordId } from "../../domain/record-id";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { createUsualDishMealWrite } from "../../meal/http/testing/create-usual-dish-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import type { IdentifiedDish } from "../domain/estimation-provider";
import { createShopItemSize } from "../domain/testing/create-shop-item-size";
import { mockCreateEstimationProviderOk } from "../durable-object/create-estimation-provider/create-estimation-provider.mock";
import {
  mockCreateShopItemSearchError,
  mockCreateShopItemSearchOk,
} from "../durable-object/create-shop-item-search/create-shop-item-search.mock";
import { readIdentifyDishesRequests } from "./testing/read-identify-dishes-requests";
import { runEstimationAlarm } from "./testing/run-estimation-alarm";
import { useFakeClock } from "./testing/use-fake-clock";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";

const createShopDish = (size: string, servings = 1): IdentifiedDish => ({
  name: "見本丼",
  quantity: 1,
  unit: "杯",
  ingredients: [
    {
      name: "ご飯",
      quantity: 250,
      unit: "g",
      edibleGrams: 250,
      foodCompositionQuery: "ご飯",
      nutritionLabel: undefined,
    },
  ],
  shopItem: { shop: "見本屋", item: "見本丼", size, servings },
});

const mockLargeSizeFound = () =>
  mockCreateShopItemSearchOk({
    items: [
      {
        name: "見本丼",
        section: undefined,
        sizes: [
          createShopItemSize({
            size: "大盛",
            nutrients: { energy_kcal: 900, protein_g: 28, fat_g: 20, carbohydrate_g: 125 },
          }),
        ],
      },
    ],
  });

describe("店の公表値の料理", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
    mockCreateConversationProviderOk({ classification: "meal" });
    mockCreateEstimationProviderOk({
      identifiedWrittenMeals: ({ sentAt }) => ({
        meals: [{ eatenAt: sentAt.localDateTime, dishes: [createShopDish("並盛")] }],
      }),
      identifiedDishes: { dishes: [createShopDish("大盛")] },
    });
  });

  const push = async (...writes: unknown[]) => {
    clock.advance(1000);
    await pushSyncWrites(sessionToken, { writes });
  };

  const pullRecordsOf = async (kind: string) =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
      .filter((change) => change.kind === kind)
      .map(({ record }) => record);

  const sendShopMeal = async () => {
    await push(createSentTextWrite({ sentText: { body: "昼は見本屋の見本丼 並盛" } }));
    await runEstimationAlarm(accountId);
  };

  const readId = async (kind: string) => String((await pullRecordsOf(kind))[0]?.["id"]);

  const pullPublishedNames = async () =>
    (await pullRecordsOf("ingredient")).map(({ name, publishedBy }) => ({ name, publishedBy }));

  describe("書いて送った食事の店の品が引けたとき", () => {
    beforeEach(async () => {
      mockCreateShopItemSearchOk();
      await sendShopMeal();
    });

    test("店の値の材料1つの料理が、栄養成分表示として、店の出どころを添えて届くこと", async () => {
      expect(await pullRecordsOf("dish")).toMatchObject([
        { name: "見本丼 並盛（見本屋）", quantity: 1, unit: "食" },
      ]);
      expect(await pullRecordsOf("ingredient")).toMatchObject([
        {
          name: "見本丼 並盛",
          quantity: 1,
          unit: "食",
          edibleGramsPerUnit: 1,
          nutrientSource: { type: "nutrition_label", labelBasisGrams: 1 },
          publishedBy: {
            shop: "見本屋",
            item: "見本丼",
            size: "並盛",
            url: "https://mihonya.example/nutrition.pdf",
            checkedAt: Date.UTC(2026, 11, 1),
            valuesChangedAt: Date.UTC(2026, 10, 20),
          },
          nutrients: {
            energy_kcal: 650,
            protein_g: 20.1,
            fat_g: 15.2,
            carbohydrate_g: 88.3,
            salt_equivalent_g: 2.5,
          },
        },
      ]);
    });

    describe("いつもの料理として写したとき", () => {
      beforeEach(async () => {
        const [dishId, ingredientId, mealId] = await Promise.all(
          ["dish", "ingredient", "meal"].map(readId),
        );
        await push(
          createUsualDishMealWrite([
            { dishId: String(dishId), ingredientIds: [String(ingredientId)] },
          ]),
        );
        await push(deleteMealWrite(String(mealId)));
      });

      test("写した材料にも、値と店の出どころが残ること", async () => {
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          {
            name: "見本丼 並盛",
            publishedBy: { shop: "見本屋", size: "並盛" },
            nutrients: { energy_kcal: 650 },
          },
        ]);
      });
    });

    describe("料理の名前を別の大きさに直したとき", () => {
      beforeEach(async () => {
        mockLargeSizeFound();
        await push(updateDishWrite(await readId("dish"), { name: "見本丼 大盛（見本屋）" }));
        await runEstimationAlarm(accountId);
      });

      test("固定の値として残さず、引き直した大きさの値に代わること", async () => {
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          {
            name: "見本丼 大盛",
            publishedBy: { size: "大盛" },
            nutrients: { energy_kcal: 900 },
          },
        ]);
      });
    });

    describe("材料の量だけを半分に直してから、料理の名前を別の大きさに直したとき", () => {
      beforeEach(async () => {
        await push(updateIngredientWrite(await readId("ingredient"), 0.5));
        mockLargeSizeFound();
        await push(updateDishWrite(await readId("dish"), { name: "見本丼 大盛（見本屋）" }));
        await runEstimationAlarm(accountId);
      });

      test("直した食数を、引き直した大きさの量にすること", async () => {
        expect(await pullRecordsOf("dish")).toMatchObject([{ quantity: 0.5, unit: "食" }]);
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          { name: "見本丼 大盛", quantity: 0.5, nutrients: { energy_kcal: 900 } },
        ]);
      });
    });

    describe("会話で、大きさの違いと半分残したことを一緒に伝えたとき", () => {
      beforeEach(async () => {
        clock.advance(60_000);
        mockLargeSizeFound();
        mockCreateConversationProviderOk({
          classification: "conversation",
          reply: ({ structuredValues }) => ({
            body: "見本丼の大盛を半分に直しました。",
            mealIds: [],
            corrections: (structuredValues.correctableMeals ?? []).flatMap(({ dishes }) =>
              dishes.flatMap(({ number, name }) => [
                { number, name, change: "rename" as const, toName: "見本丼 大盛（見本屋）" },
                { number, name, change: "multiply" as const, numerator: 1, denominator: 2 },
              ]),
            ),
          }),
        });
        await push({
          ...createSentTextWrite({ sentText: { body: "見本丼は大盛で、半分残した" } }),
          showsMealCorrections: true,
        });
        await runEstimationAlarm(accountId);
        clock.advance(1000);
        await runEstimationAlarm(accountId);
      });

      test("引き直した大きさの、半分の量にすること", async () => {
        expect(await pullRecordsOf("dish")).toMatchObject([
          { name: "見本丼 大盛（見本屋）", quantity: 0.5, unit: "食" },
        ]);
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          { name: "見本丼 大盛", quantity: 0.5, nutrients: { energy_kcal: 900 } },
        ]);
      });
    });

    describe("会話で料理を別の名前に直してから、元に戻したとき", () => {
      beforeEach(async () => {
        clock.advance(60_000);
        mockCreateConversationProviderOk({
          classification: "conversation",
          reply: ({ structuredValues }) => ({
            body: "見本丼に直しました。",
            mealIds: [],
            corrections: (structuredValues.correctableMeals ?? []).flatMap(({ dishes }) =>
              dishes
                .filter(({ isShopPublished }) => isShopPublished)
                .map(({ number, name }) => ({
                  number,
                  name,
                  change: "rename" as const,
                  toName: "見本丼",
                })),
            ),
          }),
        });
        mockCreateShopItemSearchError();
        await push({
          ...createSentTextWrite({ sentText: { body: "店のじゃなくて家の見本丼だった" } }),
          showsMealCorrections: true,
        });
        await runEstimationAlarm(accountId);
        clock.advance(1000);
        await runEstimationAlarm(accountId);
        const corrected = await pullPublishedNames();
        if (corrected.some(({ publishedBy }) => publishedBy !== undefined)) {
          throw new Error("名前の直しが当たらず、店の値のまま");
        }
        const replies = await pullRecordsOf("ai_utterance");
        await push({
          id: generateRecordId(),
          type: "undo_meal_corrections",
          aiUtteranceId: String(replies.at(-1)?.["id"]),
        });
      });

      test("店の値と出どころが元に戻ること", async () => {
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          {
            name: "見本丼 並盛",
            publishedBy: {
              shop: "見本屋",
              item: "見本丼",
              size: "並盛",
              url: "https://mihonya.example/nutrition.pdf",
              checkedAt: Date.UTC(2026, 11, 1),
              valuesChangedAt: Date.UTC(2026, 10, 20),
            },
            nutrients: { energy_kcal: 650 },
          },
        ]);
      });
    });
  });

  describe("半分だけ食べたと書いて送った店の品があるとき", () => {
    let provider: ReturnType<typeof mockCreateEstimationProviderOk>;
    beforeEach(async () => {
      provider = mockCreateEstimationProviderOk({
        identifiedWrittenMeals: ({ sentAt }) => ({
          meals: [{ eatenAt: sentAt.localDateTime, dishes: [createShopDish("並盛", 0.5)] }],
        }),
        identifiedDishes: { dishes: [createShopDish("大盛")] },
      });
      mockCreateShopItemSearchOk();
      await sendShopMeal();
    });

    describe("名前を別の大きさに直したとき", () => {
      beforeEach(async () => {
        mockLargeSizeFound();
        await push(updateDishWrite(await readId("dish"), { name: "見本丼 大盛（見本屋）" }));
        await runEstimationAlarm(accountId);
      });

      test("半分のまま、引き直した値にすること", async () => {
        expect(await pullRecordsOf("dish")).toMatchObject([{ quantity: 0.5, unit: "食" }]);
        expect(await pullRecordsOf("ingredient")).toMatchObject([
          { name: "見本丼 大盛", quantity: 0.5, nutrients: { energy_kcal: 900 } },
        ]);
      });
    });

    describe("名前を直して、店の品が引けなかったとき", () => {
      beforeEach(async () => {
        mockCreateShopItemSearchError();
        await push(updateDishWrite(await readId("dish"), { name: "家の見本丼" }));
        await runEstimationAlarm(accountId);
      });

      test("半分に決まった量として推定し直すこと", () => {
        expect(readIdentifyDishesRequests(provider).at(-1)?.target).toMatchObject({
          type: "dish",
          dish: { name: "家の見本丼", correctedQuantity: { value: 0.5, unit: "食" } },
        });
      });
    });
  });

  describe("書いて送った食事の店の品が引けなかったとき", () => {
    beforeEach(async () => {
      mockCreateShopItemSearchError();
      await sendShopMeal();
    });

    test("推定できなかったにせず、今までどおり推定した料理が届くこと", async () => {
      expect((await pullRecordsOf("meal_estimation_status")).map(({ status }) => status)).toEqual([
        "estimated",
      ]);
      expect(await pullPublishedNames()).toEqual([{ name: "ご飯", publishedBy: undefined }]);
    });
  });
});
