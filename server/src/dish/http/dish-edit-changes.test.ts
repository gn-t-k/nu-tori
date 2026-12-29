import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { type PushResults, pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { deleteIngredientWrite } from "../../ingredient/http/testing/delete-ingredient-write";
import { enterIngredientWrite } from "../../ingredient/http/testing/enter-ingredient-write";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { estimateDishIngredientWrite } from "./testing/estimate-dish-ingredient-write";
import { reestimateRenamedDish } from "./testing/reestimate-renamed-dish";
import { updateDishWrite } from "./testing/update-dish-write";

describe("推定し直してから返事が直した料理の中身を、使う人が直したとき", () => {
  let accountId: string;
  let sessionToken: string;
  let dishId: string;
  let chickenId: string;
  let riceId: string;
  let enteredId: string;
  let names: Map<unknown, string>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const clock = useFakeClock(Date.now() + 86_400_000);
    dishId = (await recordEstimatedMeal(accountId, sessionToken)).dishId("親子丼");
    await push(updateDishWrite(dishId, { name: "かつ丼" }));
    await reestimateRenamedDish(accountId, sessionToken, dishId);
    clock.advance(60_000);
    mockCreateConversationProviderOk({
      classification: "conversation",
      reply: ({ structuredValues }) => ({
        body: "鶏もも肉を100gに直しました。",
        mealIds: [],
        corrections: (structuredValues.correctableMeals ?? [])
          .flatMap(({ dishes }) => dishes.flatMap(({ ingredients }) => ingredients))
          .filter(({ name }) => name === "鶏もも肉")
          .map(({ number, name }) => ({ number, name, change: "set", quantity: 100, unit: "g" })),
      }),
    });
    await push({ ...createSentTextWrite(), showsMealCorrections: true });
    await runEstimationAlarm(accountId);

    const changes = await pull();
    const idOf = (name: string) =>
      changes.find(
        ({ kind, record }) =>
          kind === "ingredient" && record["dishId"] === dishId && record["name"] === name,
      )?.recordId ?? "";
    chickenId = idOf("鶏もも肉");
    riceId = idOf("ご飯");
    enteredId = generateRecordId();
    names = new Map([
      [dishId, "かつ丼"],
      [chickenId, "鶏もも肉"],
      [riceId, "ご飯"],
      [enteredId, "ドレッシング"],
      [changes.findLast(({ kind }) => kind === "ai_utterance")?.recordId ?? "", "返事"],
    ]);
    clock.advance(29_000);
  });

  const push = async (write: unknown) => {
    const { results } = await (
      await pushSyncWrites(sessionToken, { writes: [write] })
    ).json<PushResults>();
    if (results.some(({ result }) => result !== "applied")) {
      throw new Error(`書き込みが当たらなかった: ${JSON.stringify(results)}`);
    }
  };

  const pull = async () => (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes;

  const readRecordChanges = async () =>
    (
      await readRows(
        accountId,
        "SELECT record_type, record_id FROM record_changes ORDER BY sequence",
      )
    ).map(({ record_type, record_id }) => [record_type, names.get(record_id)]);

  const edit = async (write: unknown) => {
    const before = await readRecordChanges();
    await enableUsageEventSending(accountId);
    const captureSpy = mockPostHogCaptureEndpointOk();
    await push(write);
    return {
      changes: (await readRecordChanges()).slice(before.length),
      events: readPostHogCapturedEvents(captureSpy).map(({ event, properties }) => [
        event,
        properties["target"] ?? properties["action"],
        properties["ratio"] ?? properties["seconds_from_reestimation_ended"],
      ]),
    };
  };

  test("料理の名前と量なら、料理、比例させた材料、推定の状態、返事の順に届けること", async () => {
    expect(
      await edit(
        updateDishWrite(dishId, {
          name: "親子丼",
          quantity: {
            value: 2,
            proportionedIngredients: [
              { ingredientId: riceId, quantity: 400 },
              { ingredientId: chickenId, quantity: 200 },
            ],
          },
        }),
      ),
    ).toEqual({
      changes: [
        ["dish", "かつ丼"],
        ["ingredient", "ご飯"],
        ["ingredient", "鶏もも肉"],
        ["dish_estimation_status", "かつ丼"],
        ["ai_utterance", "返事"],
        ["usual_dishes", undefined],
      ],
      events: [
        ["estimated_quantity_corrected", "dish", 2],
        ["reestimated_dish_edited", "corrected", 89],
      ],
    });
  });

  test("材料を推定で足すなら、料理、推定の状態、返事の順に届けること", async () => {
    expect(await edit(estimateDishIngredientWrite(dishId))).toEqual({
      changes: [
        ["dish", "かつ丼"],
        ["dish_estimation_status", "かつ丼"],
        ["ai_utterance", "返事"],
        ["usual_dishes", undefined],
      ],
      events: [["reestimated_dish_edited", "corrected", 89]],
    });
  });

  test("材料の量なら、材料、料理、返事の順に届けること", async () => {
    expect(await edit(updateIngredientWrite(riceId, 100))).toEqual({
      changes: [
        ["ingredient", "ご飯"],
        ["dish", "かつ丼"],
        ["ai_utterance", "返事"],
        ["usual_dishes", undefined],
      ],
      events: [
        ["estimated_quantity_corrected", "ingredient", 0.5],
        ["reestimated_dish_edited", "corrected", 89],
      ],
    });
  });

  test("材料を消すなら、材料、料理、返事の順に届けること", async () => {
    expect(await edit(deleteIngredientWrite(riceId))).toEqual({
      changes: [
        ["ingredient", "ご飯"],
        ["dish", "かつ丼"],
        ["ai_utterance", "返事"],
        ["usual_dishes", undefined],
      ],
      events: [["reestimated_dish_edited", "corrected", 89]],
    });
  });

  test("材料を入力で入れ替えるなら、入れた材料、料理、前の材料、返事の順に届けること", async () => {
    expect(
      await edit(
        enterIngredientWrite(dishId, {
          ingredientId: enteredId,
          replacedIngredientIds: [riceId, chickenId],
        }),
      ),
    ).toEqual({
      changes: [
        ["ingredient", "ドレッシング"],
        ["dish", "かつ丼"],
        ["ingredient", "ご飯"],
        ["ingredient", "鶏もも肉"],
        ["ai_utterance", "返事"],
        ["usual_dishes", undefined],
      ],
      events: [["reestimated_dish_edited", "corrected", 89]],
    });
  });
});
