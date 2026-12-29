import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockRevokeAppleRefreshTokenOk } from "../../auth/revoke-apple-refresh-token/revoke-apple-refresh-token.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { createDishWrite } from "../../dish/http/testing/create-dish-write";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { estimateDishIngredientWrite } from "../../dish/http/testing/estimate-dish-ingredient-write";
import { reestimateRenamedDish } from "../../dish/http/testing/reestimate-renamed-dish";
import { updateDishWrite } from "../../dish/http/testing/update-dish-write";
import { recordEstimatedMeal } from "../../estimation/http/testing/record-estimated-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { app } from "../../http/app";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { type PushResults, pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { deleteIngredientWrite } from "../../ingredient/http/testing/delete-ingredient-write";
import { enterIngredientWrite } from "../../ingredient/http/testing/enter-ingredient-write";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { updateMealWrite } from "../../meal/http/testing/update-meal-write";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { resendSentTextAsConversationWrite } from "../../sent-text/http/testing/resend-sent-text-as-conversation-write";
import { mockCreateConversationProviderOk } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";
import type { CorrectableMeal } from "../domain/correctable-meal";
import type { MealCorrectionAnswer } from "../domain/meal-correction-answer";
import { readGenerateReplyContexts } from "./testing/read-generate-reply-contexts";

describe("書いて伝えた食事の直しを、返事と一緒に当てる", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let meal: Awaited<ReturnType<typeof recordEstimatedMeal>>;
  let oyakodonId: string;
  let greenTeaId: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockRevokeAppleRefreshTokenOk();
    mockCreateEstimationProviderOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const tomorrow = new Date(Date.now() + 86_400_000);
    clock = useFakeClock(
      Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate() + 1, 3),
    );
    meal = await recordEstimatedMeal(accountId, sessionToken);
    oyakodonId = meal.dishId("親子丼");
    greenTeaId = meal.dishId("緑茶");
    clock.advance(60_000);
  });

  const send = async (
    corrections: (meals: readonly CorrectableMeal[]) => MealCorrectionAnswer[],
    { showsMealCorrections = true } = {},
  ) => {
    const spy = reply(corrections);
    await pushSyncWrites(sessionToken, {
      writes: [
        {
          ...createSentTextWrite({ sentText: { body: "半分残した" } }),
          ...(showsMealCorrections ? { showsMealCorrections } : {}),
        },
      ],
    });
    await runEstimationAlarm(accountId);
    return spy;
  };

  const push = async (...writes: unknown[]) => {
    clock.advance(1000);
    const response = await pushSyncWrites(sessionToken, { writes });
    return (await response.json<PushResults>()).results.map(({ result }) => result);
  };

  const pull = async (afterSequence = 0) =>
    (await (await pullSyncChanges(sessionToken, { afterSequence })).json<PullResult>()).changes;

  const pullRecordsOf = async (kind: string) =>
    (await pull()).filter((change) => change.kind === kind).map(({ record }) => record);

  const pullDishes = async () => {
    const ingredients = await pullRecordsOf("ingredient");
    return (await pullRecordsOf("dish"))
      .toSorted((a, b) => Number(a["positionInMeal"]) - Number(b["positionInMeal"]))
      .map((dish) => ({
        name: dish["name"],
        quantity: dish["quantity"],
        ingredients: ingredients
          .filter((ingredient) => ingredient["dishId"] === dish["id"])
          .toSorted((a, b) => Number(a["positionInDish"]) - Number(b["positionInDish"]))
          .map((ingredient) => [ingredient["name"], ingredient["quantity"]]),
      }));
  };

  const pullContents = async () => {
    const dishIds = (await pullRecordsOf("dish")).map(({ id }) => id);
    return [...(await pullRecordsOf("dish")), ...(await pullRecordsOf("ingredient"))]
      .filter(({ id, dishId }) => dishIds.includes(dishId ?? id))
      .map((record) => ({ ...record, id: undefined, dishId: undefined, version: undefined }))
      .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  };

  const readUndoStates = async (afterSequence = 0) =>
    (await pull(afterSequence))
      .filter(({ kind }) => kind === "ai_utterance")
      .map(({ record }) => record["mealCorrectionsUndo"]);

  const findLastSequence = async () => Math.max(...(await pull()).map(({ sequence }) => sequence));

  const findLatestReplyId = async () =>
    (await pull()).findLast(({ kind }) => kind === "ai_utterance")?.recordId;

  const undoLatest = async () => push(undoMealCorrectionsWrite(await findLatestReplyId()));

  const readSnapshotCount = async () =>
    (await readRows(accountId, "SELECT count(*) AS total FROM corrected_dish_snapshots"))[0]?.[
      "total"
    ];

  const editThenUndo = async (edit: unknown) => {
    await send(halve);
    const beforeEdit = await findLastSequence();
    const editResults = await push(edit);
    const statesAfterEdit = await readUndoStates(beforeEdit);
    const snapshotCount = await readSnapshotCount();
    const edited = await pullDishes();
    const beforeUndo = await findLastSequence();
    const undoResults = await undoLatest();
    return {
      editResults,
      statesAfterEdit,
      snapshotCount,
      undoResults,
      statesAfterUndo: await readUndoStates(beforeUndo),
      isKept: JSON.stringify(await pullDishes()) === JSON.stringify(edited),
    };
  };

  const answerWhileEditing = async (
    corrections: (meals: readonly CorrectableMeal[]) => MealCorrectionAnswer[],
  ) => {
    mockCreateConversationProviderOk({
      classification: "conversation",
      reply: async ({ structuredValues }) => {
        await pushSyncWrites(sessionToken, {
          writes: [updateIngredientWrite(meal.ingredientId("ご飯"), 160)],
        });
        return {
          body: "ご飯を200gに直しました。",
          mealIds: [],
          corrections: corrections(structuredValues.correctableMeals ?? []),
        };
      },
    });
    await push({ ...createSentTextWrite(), showsMealCorrections: true });
    await runEstimationAlarm(accountId);
  };

  const listCorrectableDishNames = async () => {
    clock.advance(60_000);
    const spy = await send(() => []);
    return readGenerateReplyContexts(spy).flatMap(
      ({ structuredValues }) =>
        structuredValues.correctableMeals?.flatMap(({ dishes }) =>
          dishes.map(({ name }) => name),
        ) ?? [],
    );
  };

  describe("返事が届いたとき", () => {
    test("料理と材料の量が変わり、当てた直しが返事に付いていること", async () => {
      await send(halve);

      expect(await pullDishes()).toEqual([
        {
          name: "親子丼",
          quantity: 0.5,
          ingredients: [
            ["鶏もも肉", 40],
            ["ご飯", 100],
          ],
        },
        oneGreenTea,
      ]);
      expect(await pullRecordsOf("ai_utterance")).toEqual([
        expect.objectContaining({
          mealCorrections: [
            {
              type: "dish_quantity",
              mealId: meal.mealId,
              dishId: oyakodonId,
              name: "親子丼",
              unit: "杯",
              fromQuantity: 1,
              toQuantity: 0.5,
            },
          ],
          mealCorrectionsUndo: "available",
        }),
      ]);
    });

    test("変わった料理・材料・いつもの料理と返事が、変更の並びに載ること", async () => {
      await send(halve);
      const kinds = (await pull(meal.lastSequence)).map(({ kind }) => kind);

      expect(kinds.toSorted()).toEqual([
        "ai_utterance",
        "dish",
        "ingredient",
        "ingredient",
        "sent_text",
        "sent_text_status",
        "usual_dishes",
        "usual_meal_times_absence",
      ]);
    });

    test("材料の量・材料の削除・料理の名前・料理の削除が当たり、一覧の順に返事へ付くこと", async () => {
      await send((meals) => [
        { ...targetNamed(meals, "緑茶"), change: "rename", toName: "麦茶" },
        { ...targetNamed(meals, "ご飯"), change: "set", quantity: 100, unit: "g" },
        ...removeChicken(meals),
      ]);
      const renamed = await pullDishes();
      await reestimateRenamedDish(accountId, sessionToken, greenTeaId);
      clock.advance(60_000);
      await send((meals) => [{ ...targetNamed(meals, "麦茶"), change: "remove" }]);

      expect(renamed).toMatchObject([
        { name: "親子丼", quantity: 1, ingredients: [["ご飯", 100]] },
        { name: "麦茶" },
      ]);
      expect(await pullDishes()).toMatchObject([{ name: "親子丼" }]);
      expect(
        (await pullRecordsOf("ai_utterance")).map(({ mealCorrections }) => mealCorrections),
      ).toEqual([
        [
          {
            type: "ingredient_deletion",
            mealId: meal.mealId,
            dishId: oyakodonId,
            dishName: "親子丼",
            ingredientId: meal.ingredientId("鶏もも肉"),
            name: "鶏もも肉",
          },
          {
            type: "ingredient_quantity",
            mealId: meal.mealId,
            dishId: oyakodonId,
            dishName: "親子丼",
            ingredientId: meal.ingredientId("ご飯"),
            name: "ご飯",
            unit: "g",
            fromQuantity: 200,
            toQuantity: 100,
          },
          {
            type: "dish_name",
            mealId: meal.mealId,
            dishId: greenTeaId,
            name: "緑茶",
            toName: "麦茶",
          },
        ],
        [{ type: "dish_deletion", mealId: meal.mealId, dishId: greenTeaId, name: "麦茶" }],
      ]);
    });

    test("直しの控えが文章を送った要求に続き、要求の行が増えないこと", async () => {
      await send(halve);

      expect(
        await readRows(
          accountId,
          "SELECT kind, record_type, position_in_request FROM sync_write_receipts WHERE sync_request_log_id = (SELECT sync_request_log_id FROM sync_write_receipts WHERE record_type = 'sent_text') ORDER BY position_in_request",
        ),
      ).toEqual([
        { kind: "create", record_type: "sent_text", position_in_request: 0 },
        { kind: "update", record_type: "dish", position_in_request: 1 },
      ]);
    });
  });

  test("旗の無い文章では、直せる料理を文脈に入れず、記録が変わらないこと", async () => {
    const before = await pullDishes();
    const spy = await send(() => [], { showsMealCorrections: false });

    expect(
      readGenerateReplyContexts(spy).map(
        ({ structuredValues }) => structuredValues.correctableMeals,
      ),
    ).toEqual([undefined]);
    expect(await pullDishes()).toEqual(before);
    expect(await pullRecordsOf("ai_utterance")).toEqual([
      expect.objectContaining({ mealCorrections: [], mealCorrectionsUndo: "unavailable" }),
    ]);
  });

  test("一覧に無い番号を答えたら、返事にも記録にもせず、読めない応答として記録すること", async () => {
    const before = await pullDishes();
    await send(() => [{ number: 99, name: "親子丼", change: "remove" }]);

    expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    expect(await pullDishes()).toEqual(before);
    expect(
      await readRows(accountId, "SELECT result FROM reply_generation_attempt_results"),
    ).toEqual([{ result: "invalid_response" }]);
  });

  test("一度失敗してやり直した返事でも、直しは1回だけ当たること", async () => {
    await send(() => [{ number: 99, name: "親子丼", change: "remove" }]);
    reply(halve);
    clock.advance(3_600_000);
    await runEstimationAlarm(accountId);
    clock.advance(3_600_000);
    await runEstimationAlarm(accountId);

    expect(await pullDishes()).toMatchObject([{ name: "親子丼", quantity: 0.5 }, oneGreenTea]);
    expect(await pullRecordsOf("ai_utterance")).toHaveLength(1);
  });

  describe("返事を作るあいだに、端末が食事を直したとき", () => {
    beforeEach(() => {
      const editDuringFirstAttempt = vi
        .fn<() => Response | Promise<Response> | undefined>()
        .mockImplementationOnce(() =>
          pushSyncWrites(sessionToken, {
            writes: [updateIngredientWrite(meal.ingredientId("ご飯"), 160)],
          }),
        );
      mockCreateConversationProviderOk({
        classification: "conversation",
        reply: async ({ structuredValues }) => {
          await editDuringFirstAttempt();
          return {
            body: "親子丼を半分に直しました。",
            mealIds: [],
            corrections: halve(structuredValues.correctableMeals ?? []),
          };
        },
      });
    });

    test("その食事には当てず、やり直しで今の量から当てること", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [{ ...createSentTextWrite(), showsMealCorrections: true }],
      });
      await runEstimationAlarm(accountId);
      const afterFirstAttempt = await pullDishes();
      const repliesAfterFirstAttempt = await pullRecordsOf("ai_utterance");
      clock.advance(3_600_000);
      await runEstimationAlarm(accountId);

      expect(afterFirstAttempt).toMatchObject([
        {
          quantity: 1,
          ingredients: [
            ["鶏もも肉", 80],
            ["ご飯", 160],
          ],
        },
        oneGreenTea,
      ]);
      expect(repliesAfterFirstAttempt).toEqual([]);
      expect(await pullDishes()).toMatchObject([
        {
          quantity: 0.5,
          ingredients: [
            ["鶏もも肉", 40],
            ["ご飯", 80],
          ],
        },
        oneGreenTea,
      ]);
    });
  });

  describe("今と同じ値の直しを答えるあいだに、端末がその食事を直したとき", () => {
    test("当てる直しが1つも無くても、返事にしないこと", async () => {
      await answerWhileEditing(keepRice);

      expect(await pullRecordsOf("ai_utterance")).toEqual([]);
    });

    test("ほかの食事に当てる直しがあっても、返事にも記録にもしないこと", async () => {
      const other = await recordEstimatedMeal(accountId, sessionToken);
      clock.advance(60_000);
      await answerWhileEditing((meals) => [
        ...keepRice(meals.filter(({ mealId }) => mealId === meal.mealId)),
        ...halve(meals.filter(({ mealId }) => mealId === other.mealId)),
      ]);

      expect(await pullRecordsOf("ai_utterance")).toEqual([]);
      expect((await pullDishes()).map(({ quantity }) => quantity)).toEqual([1, 1, 1, 1]);
    });
  });

  test("同じ料理の名前と量を答えたら、名前だけが当たること", async () => {
    await send((meals) => [...halve(meals), ...rename(meals)]);

    expect(await pullDishes()).toMatchObject([{ name: "かつ丼", quantity: 1 }, oneGreenTea]);
    expect(await pullRecordsOf("ai_utterance")).toEqual([
      expect.objectContaining({
        mealCorrections: [expect.objectContaining({ type: "dish_name", toName: "かつ丼" })],
      }),
    ]);
  });

  describe("元に戻す書き込みが届いたとき", () => {
    test("量だけの直しが、使う人が直してあった材料の量と量の出どころまで元に戻ること", async () => {
      await push(updateIngredientWrite(meal.ingredientId("ご飯"), 66.67));
      const before = await pullContents();
      await send(halve);
      const corrected = await pullDishes();
      const results = await undoLatest();

      expect(corrected).toMatchObject([{ quantity: 0.5 }, oneGreenTea]);
      expect(results).toEqual(["applied"]);
      expect(await pullContents()).toEqual(before);
      expect(await readUndoStates()).toEqual(["undone"]);
      expect(await readSnapshotCount()).toBe(0);
    });

    test("推定し直しの終わった名前の直しが、新しい ID の料理で元に戻ること", async () => {
      const before = await pullDishes();
      await send(rename);
      await reestimateRenamedDish(accountId, sessionToken, oyakodonId);
      await undoLatest();
      const dishes = await pullRecordsOf("dish");

      expect(await pullDishes()).toEqual(before);
      expect(dishes.map(({ id }) => id)).not.toContain(oyakodonId);
      expect(await readSnapshotCount()).toBe(0);
    });

    test("名前の直しの推定し直しの途中でも元に戻り、推定し直しが当たらないこと", async () => {
      const before = await pullDishes();
      await send(rename);
      await undoLatest();
      clock.advance(3_600_000);
      await runEstimationAlarm(accountId);

      expect(await pullDishes()).toEqual(before);
    });

    test("消した料理が、同じ並びに元の栄養で戻ること", async () => {
      const before = await pullDishes();
      const ingredientsBefore = await pullRecordsOf("ingredient");
      await send(removeTea);
      await undoLatest();

      expect(await pullDishes()).toEqual(before);
      expect(teaOf(await pullRecordsOf("ingredient"))).toEqual(teaOf(ingredientsBefore));
    });

    test("消した材料が戻り、使う人が足した材料は足した材料のままであること", async () => {
      await push(enterIngredientWrite(oyakodonId));
      const before = await pullDishes();
      await send(removeChicken);
      await undoLatest();
      const added = (await pullRecordsOf("ingredient")).filter(({ addedByUser }) => addedByUser);

      expect(await pullDishes()).toEqual(before);
      expect(added.map(({ name }) => name)).toEqual(["ドレッシング"]);
    });

    test("同じ料理の材料の量と削除を、両方とも戻すこと", async () => {
      const before = await pullDishes();
      await send((meals) => [
        { ...targetNamed(meals, "ご飯"), change: "set", quantity: 100, unit: "g" },
        ...removeChicken(meals),
      ]);
      await undoLatest();

      expect(await pullDishes()).toEqual(before);
    });

    test("量を直した料理と消した料理を、両方とも戻すこと", async () => {
      const before = await pullDishes();
      await send((meals) => [...halve(meals), ...removeTea(meals)]);
      await undoLatest();

      expect(await pullDishes()).toEqual(before);
    });

    test("変わった料理・材料・いつもの料理と返事が、変更の並びに載ること", async () => {
      await send(removeTea);
      const lastSequence = await findLastSequence();
      await undoLatest();

      expect((await pull(lastSequence)).map(({ kind }) => kind).toSorted()).toEqual([
        "ai_utterance",
        "dish",
        "ingredient",
        "usual_dishes",
      ]);
    });

    test("2回目を断らず、料理を増やさないこと", async () => {
      await send(removeTea);
      await undoLatest();
      const restored = await pullDishes();

      expect(await undoLatest()).toEqual(["applied"]);
      expect(await pullDishes()).toEqual(restored);
    });

    test("知らない返事の ID を断らないこと", async () => {
      expect(await push(undoMealCorrectionsWrite(generateRecordId()))).toEqual(["applied"]);
    });

    test("戻したあとの料理を、使う人が名前も量も直せること", async () => {
      await send(removeTea);
      await undoLatest();
      const tea = (await pull()).find(
        ({ kind, record }) => kind === "dish" && record["name"] === "緑茶",
      );
      const teaIngredient = (await pull()).find(
        ({ kind, record }) => kind === "ingredient" && record["dishId"] === tea?.recordId,
      );

      expect(tea?.record["quantity"]).toBe(1);
      expect(
        await push(
          updateDishWrite(String(tea?.recordId), {
            name: "麦茶",
            quantity: {
              value: 2,
              proportionedIngredients: [
                { ingredientId: String(teaIngredient?.recordId), quantity: 2 },
              ],
            },
          }),
        ),
      ).toEqual(["applied"]);
    });
  });

  describe("直したあとに料理が変わったとき", () => {
    test("使う人が料理の名前を直したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(updateDishWrite(oyakodonId, { name: "かつ丼" }))).toEqual(
        closedByEdit,
      );
    });

    test("使う人が料理の量を直したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(
        await editThenUndo(
          updateDishWrite(oyakodonId, {
            name: "親子丼",
            quantity: {
              value: 2,
              proportionedIngredients: ["ご飯", "鶏もも肉"].map((name) => ({
                ingredientId: meal.ingredientId(name),
                quantity: 300,
              })),
            },
          }),
        ),
      ).toEqual(closedByEdit);
    });

    test("使う人が料理を消したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(deleteDishWrite(oyakodonId))).toEqual(closedByEdit);
    });

    test("使う人が材料を推定で足したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(estimateDishIngredientWrite(oyakodonId))).toEqual(closedByEdit);
    });

    test("使う人が材料の量を直したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(updateIngredientWrite(meal.ingredientId("ご飯"), 120))).toEqual(
        closedByEdit,
      );
    });

    test("使う人が材料を消したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(deleteIngredientWrite(meal.ingredientId("ご飯")))).toEqual(
        closedByEdit,
      );
    });

    test("使う人が材料を入力で足したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(enterIngredientWrite(oyakodonId))).toEqual(closedByEdit);
    });

    test("使う人が食事を消したら、戻せないことが届き、元に戻す書き込みで何も変わらないこと", async () => {
      expect(await editThenUndo(deleteMealWrite(meal.mealId))).toEqual(closedByEdit);
    });

    test("返事が消した料理の食事を使う人が消しても、戻せないことが届くこと", async () => {
      await send(removeTea);
      const beforeEdit = await findLastSequence();
      await push(deleteMealWrite(meal.mealId));

      expect(await readUndoStates(beforeEdit)).toEqual(["unavailable"]);
      expect(await readSnapshotCount()).toBe(0);
    });

    describe("直した食事が、文章から作った食事のとき", () => {
      let mealSentTextId: string;
      beforeEach(async () => {
        await push(deleteMealWrite(meal.mealId));
        mockCreateConversationProviderOk({ classification: "meal" });
        mealSentTextId = generateRecordId();
        await push(createSentTextWrite({ sentText: { id: mealSentTextId } }));
        await runEstimationAlarm(accountId);
        clock.advance(60_000);
        await send(halve);
      });

      test("その文章を会話として送り直すと、戻せないことが届くこと", async () => {
        const states = await readUndoStates();
        await push(resendSentTextAsConversationWrite(mealSentTextId));

        expect(states).toEqual(["available"]);
        expect(await readUndoStates()).toEqual(["unavailable"]);
      });
    });

    test("1つの返事が直した2つの料理の片方だけが変わったら、もう片方だけが戻ること", async () => {
      await send((meals) => [...halve(meals), ...removeTea(meals)]);
      await push(updateIngredientWrite(meal.ingredientId("ご飯"), 120));
      const states = await readUndoStates();
      await undoLatest();

      expect(states).toEqual(["available"]);
      expect(await pullDishes()).toEqual([
        {
          name: "親子丼",
          quantity: 0.5,
          ingredients: [
            ["鶏もも肉", 40],
            ["ご飯", 120],
          ],
        },
        oneGreenTea,
      ]);
      expect(await readUndoStates()).toEqual(["undone"]);
    });

    test("ほかの料理だけが変わったら、戻せるままであること", async () => {
      await send(halve);
      await push(deleteDishWrite(greenTeaId));

      expect(await readUndoStates()).toEqual(["available"]);
    });

    test("食事の時刻だけが変わったら、戻せるままで、料理が元に戻ること", async () => {
      const before = await pullDishes();
      await send(halve);
      await push(updateMealWrite(meal.mealId, Date.now() - 3_600_000));
      const states = await readUndoStates();
      await undoLatest();

      expect(states).toEqual(["available"]);
      expect(await pullDishes()).toEqual(before);
    });

    test("今と同じ値の書き込みでは、戻せるままであること", async () => {
      await send(halve);
      await push(updateIngredientWrite(meal.ingredientId("ご飯"), 100));

      expect(await readUndoStates()).toEqual(["available"]);
    });

    test("名前の直しで始まった推定し直しが当たっただけなら、戻せるままであること", async () => {
      await send(rename);
      await reestimateRenamedDish(accountId, sessionToken, oyakodonId);

      expect(await readUndoStates()).toEqual(["available"]);
    });
  });

  describe("続けて2つの返事が同じ料理を直したとき", () => {
    let firstReplyId: string | undefined;
    let betweenReplies: Awaited<ReturnType<typeof pullDishes>>;
    let beforeSecond: number;
    beforeEach(async () => {
      await send(removeChicken);
      firstReplyId = await findLatestReplyId();
      betweenReplies = await pullDishes();
      beforeSecond = await findLastSequence();
      clock.advance(60_000);
      await send((meals) => [
        { ...targetNamed(meals, "ご飯"), change: "set", quantity: 100, unit: "g" },
      ]);
    });

    test("先の返事が戻せなくなって届き、あとの返事が戻せること", async () => {
      expect(await readUndoStates(beforeSecond)).toEqual(["unavailable", "available"]);
    });

    test("先の返事を元に戻しても、あとの直しが残ること", async () => {
      const corrected = await pullDishes();
      await push(undoMealCorrectionsWrite(firstReplyId));

      expect(await pullDishes()).toEqual(corrected);
    });

    test("あとの返事を元に戻すと、先の返事が直したところまで戻り、先の返事は戻せないままであること", async () => {
      await undoLatest();
      await push(undoMealCorrectionsWrite(firstReplyId));

      expect(await pullDishes()).toEqual(betweenReplies);
      expect(await readUndoStates()).toEqual(expect.arrayContaining(["undone", "unavailable"]));
    });
  });

  describe("推定できなかった料理が食事にあるとき", () => {
    let unknownDishId: string;
    beforeEach(async () => {
      mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
      unknownDishId = generateRecordId();
      await push(createDishWrite(meal.mealId, { dishId: unknownDishId, name: "謎の料理" }));
      await runEstimationAlarm(accountId);
    });

    test("その料理だけを、直せる料理に入れないこと", async () => {
      expect(await listCorrectableDishNames()).toEqual(["親子丼", "緑茶"]);
    });

    test("材料を自分で足して量の無いままの料理も、直せる料理に入れないこと", async () => {
      await push(enterIngredientWrite(unknownDishId));

      expect(await listCorrectableDishNames()).toEqual(["親子丼", "緑茶"]);
    });

    test("名前を直した推定し直しでも推定できなかった料理を、直せる料理に入れないこと", async () => {
      await push(updateDishWrite(oyakodonId, { name: "謎の丼" }));
      await runEstimationAlarm(accountId);

      expect(await listCorrectableDishNames()).toEqual(["緑茶"]);
    });

    test("材料の追加に失敗した料理を、直せる料理に入れないこと", async () => {
      await push(estimateDishIngredientWrite(oyakodonId));
      await runEstimationAlarm(accountId);

      expect(await listCorrectableDishNames()).toEqual(["緑茶"]);
    });

    test("ほかの料理が全部消える直しを当て、元に戻せること", async () => {
      clock.advance(60_000);
      const before = await pullDishes();
      await send((meals) => [
        { ...targetNamed(meals, "親子丼"), change: "remove" },
        ...removeTea(meals),
      ]);
      const corrected = await pullDishes();
      await undoLatest();

      expect(corrected).toMatchObject([{ name: "謎の料理" }]);
      expect(await pullDishes()).toEqual(before);
    });
  });

  test("アカウントを消したら、直しと控えの表も消えること", async () => {
    await send(removeChicken);
    const correctionTables =
      "SELECT name FROM sqlite_schema WHERE name LIKE '%correct%' ORDER BY name";
    const kept = await readRows(accountId, correctionTables);
    await app.request(
      "/v1/account",
      { method: "DELETE", headers: { authorization: `Bearer ${sessionToken}` } },
      env,
    );

    expect(kept).toContainEqual({ name: "corrected_dish_snapshots" });
    expect(await readRows(accountId, correctionTables)).toEqual([]);
  });

  test("読み分けに、この文章より前に送った昨日と今日の食事を渡すこと", async () => {
    const spy = await send(() => [], { showsMealCorrections: false });
    const provider = spy.mock.results[0]?.value;

    expect(provider && vi.mocked(provider.classifySentText).mock.calls).toEqual([
      [
        {
          body: "半分残した",
          recentMeals: [
            expect.objectContaining({
              day: "today",
              estimation: "settled",
              dishes: expect.arrayContaining([expect.objectContaining({ name: "親子丼" })]),
            }),
          ],
        },
      ],
    ]);
  });
});

const oneGreenTea = { name: "緑茶", quantity: 1, ingredients: [["緑茶", 1]] };

const closedByEdit = {
  editResults: ["applied"],
  statesAfterEdit: ["unavailable"],
  snapshotCount: 0,
  undoResults: ["applied"],
  statesAfterUndo: ["unavailable"],
  isKept: true,
};

const undoMealCorrectionsWrite = (aiUtteranceId: string | undefined) => ({
  id: generateRecordId(),
  type: "undo_meal_corrections",
  aiUtteranceId,
});

const reply = (corrections: (meals: readonly CorrectableMeal[]) => MealCorrectionAnswer[]) =>
  mockCreateConversationProviderOk({
    classification: "conversation",
    reply: ({ structuredValues }) => ({
      body: "親子丼を半分に直しました。",
      mealIds: [],
      corrections: corrections(structuredValues.correctableMeals ?? []),
    }),
  });

const targetNamed = (meals: readonly CorrectableMeal[], name: string) => {
  const found = meals
    .flatMap(({ dishes }) => dishes.flatMap((dish) => [dish, ...dish.ingredients]))
    .find((item) => item.name === name);
  if (found === undefined) {
    throw new Error(`直せる料理と材料に ${name} が無い`);
  }
  return { number: found.number, name };
};

const halve = (meals: readonly CorrectableMeal[]): MealCorrectionAnswer[] => [
  { ...targetNamed(meals, "親子丼"), change: "multiply", numerator: 1, denominator: 2 },
];

const keepRice = (meals: readonly CorrectableMeal[]): MealCorrectionAnswer[] => [
  { ...targetNamed(meals, "ご飯"), change: "set", quantity: 200, unit: "g" },
];

const rename = (meals: readonly CorrectableMeal[]): MealCorrectionAnswer[] => [
  { ...targetNamed(meals, "親子丼"), change: "rename", toName: "かつ丼" },
];

const removeTea = (meals: readonly CorrectableMeal[]): MealCorrectionAnswer[] => [
  { ...targetNamed(meals, "緑茶"), change: "remove" },
];

const removeChicken = (meals: readonly CorrectableMeal[]): MealCorrectionAnswer[] => [
  { ...targetNamed(meals, "鶏もも肉"), change: "remove" },
];

const teaOf = (ingredients: Record<string, unknown>[]) =>
  ingredients
    .filter(({ name }) => name === "緑茶")
    .map((ingredient) => ({ ...ingredient, id: undefined, dishId: undefined }));
