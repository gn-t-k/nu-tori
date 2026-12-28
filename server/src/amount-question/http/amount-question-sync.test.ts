import { beforeEach, describe, expect, test } from "vitest";
import { updatePersonalNoteReadingSettingWrite } from "../../account-settings/http/testing/update-personal-note-reading-setting-write";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordPhotographedMeal } from "../../estimation/http/testing/record-photographed-meal";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { type PushResults, pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { createPersonalNoteWrite } from "../../personal-note/http/testing/create-personal-note-write";
import { deletePersonalNoteWrite } from "../../personal-note/http/testing/delete-personal-note-write";
import { updatePersonalNoteWrite } from "../../personal-note/http/testing/update-personal-note-write";
import { answerAmountQuestionWrite } from "./testing/answer-amount-question-write";

const oneDay = 86_400_000;

describe("推定した食事の主食の量を聞く", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [oyakodon] } });
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    const now = new Date();
    clock = useFakeClock(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 3),
    );
  });

  const push = async (...writes: unknown[]) => {
    clock.advance(1000);
    const response = await pushSyncWrites(sessionToken, {
      writes,
      clientState: { appVersion: "1.4.0" },
    });
    return (await response.json<PushResults>()).results;
  };

  const pull = async () =>
    (
      await (
        await pullSyncChanges(sessionToken, { clientState: { appVersion: "1.4.0" } })
      ).json<PullResult>()
    ).changes;

  const recordMeal = async (caption?: string) => {
    clock.advance(1000);
    const mealId = await recordPhotographedMeal(
      sessionToken,
      caption === undefined ? {} : { sentText: { id: generateRecordId(), body: caption } },
    );
    clock.advance(1000);
    await pull();
    await runEstimationAlarm(accountId);
    return mealId;
  };

  const recordMealsOnSeparateDays = async (answers: readonly (number | undefined)[]) => {
    const mealIds: string[] = [];
    for (const grams of answers) {
      clock.advance(oneDay);
      const mealId = await recordMeal();
      mealIds.push(mealId);
      if (grams !== undefined) {
        await push(answerAmountQuestionWrite(mealId, grams));
      }
    }
    return mealIds;
  };

  const readQuestion = async (mealId: string) =>
    (await pull()).find(({ kind, recordId }) => kind === "amount_question" && recordId === mealId)
      ?.record;

  const readRiceOf = async (mealId: string) => {
    const changes = await pull();
    const dishIds = changes
      .filter(({ kind, record }) => kind === "dish" && record["mealId"] === mealId)
      .map(({ recordId }) => recordId);
    return changes.find(
      ({ kind, record }) =>
        kind === "ingredient" &&
        record["name"] === "ご飯" &&
        dishIds.includes(String(record["dishId"])),
    )?.record;
  };

  const readNotes = async () =>
    (await pull())
      .filter(({ kind }) => kind === "personal_note")
      .map(({ recordId, record }) => ({ id: recordId, body: record["body"] }));

  describe("量の分からないご飯が 200 kcal 以上の食事を推定したとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mealId = await recordMeal();
    });

    test("ご飯の量を聞く質問が届くこと", async () => {
      expect(await readQuestion(mealId)).toEqual({
        mealId,
        ingredientId: (await readRiceOf(mealId))?.["id"],
        subject: "ご飯",
        estimatedGrams: 200,
        choices: [
          { label: "軽め", grams: 150 },
          { label: "ふつう", grams: 200 },
          { label: "大盛り", grams: 300 },
        ],
      });
    });

    test("材料の量の直しと一緒に答えると、材料の量が直り、答えが残ること", async () => {
      const ingredientId = String((await readRiceOf(mealId))?.["id"]);

      const results = await push(
        updateIngredientWrite(ingredientId, 300),
        answerAmountQuestionWrite(mealId, 300),
      );

      expect(results.map(({ result }) => result)).toEqual(["applied", "applied"]);
      expect(await readRiceOf(mealId)).toMatchObject({
        quantity: 300,
        quantitySource: "corrected",
      });
      expect(await readQuestion(mealId)).toMatchObject({
        estimatedGrams: 200,
        answeredGrams: 300,
      });
    });

    test("見積もりと同じ量を答えても、答えが残ること", async () => {
      await push(answerAmountQuestionWrite(mealId, 200));

      expect(await readQuestion(mealId)).toMatchObject({ answeredGrams: 200 });
    });

    test("答え直すと、あとの答えになること", async () => {
      await push(answerAmountQuestionWrite(mealId, 300));
      await push(answerAmountQuestionWrite(mealId, 150));

      expect(await readQuestion(mealId)).toMatchObject({ answeredGrams: 150 });
    });

    test("0 g の答えは断り、答えを残さないこと", async () => {
      const results = await push(answerAmountQuestionWrite(mealId, 0));

      expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual(["out_of_range"]);
      expect(await readQuestion(mealId)).not.toHaveProperty("answeredGrams");
    });

    test("食事を消すと、質問の削除の印が届くこと", async () => {
      await push(deleteMealWrite(mealId));

      expect((await pull()).filter(({ recordId }) => recordId === mealId)).toContainEqual(
        expect.objectContaining({ kind: "amount_question_deletion", record: {} }),
      );
    });

    test("消した食事への答えは、断らずに読み飛ばすこと", async () => {
      await push(deleteMealWrite(mealId));

      const results = await push(answerAmountQuestionWrite(mealId, 300));

      expect(results.map(({ result }) => result)).toEqual(["ignored_tombstone"]);
    });

    test("同じ日の次の食事では聞かないこと", async () => {
      expect(await readQuestion(await recordMeal())).toBeUndefined();
    });

    test("聞いた食事を消しても、同じ日の次の食事では聞かないこと", async () => {
      await push(deleteMealWrite(mealId));

      expect(await readQuestion(await recordMeal())).toBeUndefined();
    });

    test("次の日の食事では、また聞くこと", async () => {
      clock.advance(oneDay);

      expect(await readQuestion(await recordMeal())).toBeDefined();
    });
  });

  test("質問のない食事への答えは断ること", async () => {
    const results = await push(answerAmountQuestionWrite(generateRecordId(), 300));

    expect(results.map(({ rejectionReason }) => rejectionReason)).toEqual(["record_not_found"]);
  });

  test("添えた文に量があれば聞かないこと", async () => {
    expect(await readQuestion(await recordMeal("ご飯300g"))).toBeUndefined();
  });

  test("添えた文に量がなければ聞くこと", async () => {
    expect(await readQuestion(await recordMeal("家で作った"))).toBeDefined();
  });

  test("その盛り方の量を覚えていれば聞かないこと", async () => {
    await push(createPersonalNoteWrite({ id: generateRecordId(), body: "ご飯はいつも200g" }));

    expect(await readQuestion(await recordMeal())).toBeUndefined();
  });

  test("質問を出せない版のアプリでは聞かないこと", async () => {
    const mealId = await recordPhotographedMeal(sessionToken);
    await runEstimationAlarm(accountId);

    expect(await readQuestion(mealId)).toBeUndefined();
  });

  test("続けて3回答えなければ、次から聞かないこと", async () => {
    const mealIds = await recordMealsOnSeparateDays([undefined, undefined, undefined, undefined]);

    expect(await Promise.all(mealIds.map(readQuestion))).toEqual([
      expect.anything(),
      expect.anything(),
      expect.anything(),
      undefined,
    ]);
  });

  describe("続けて2回、同じ量を答えたとき", () => {
    let mealIds: string[];
    beforeEach(async () => {
      mealIds = await recordMealsOnSeparateDays([300, 300]);
    });

    test("覚えていることに足し、答えにその ID が付くこと", async () => {
      const notes = await readNotes();

      expect(notes.map(({ body }) => body)).toEqual(["丼やカレーのご飯は 300 g"]);
      expect(await readQuestion(String(mealIds[1]))).toMatchObject({
        rememberedNoteId: notes[0]?.id,
      });
    });

    test("次の日から聞かないこと", async () => {
      const [mealId] = await recordMealsOnSeparateDays([undefined]);

      expect(await readQuestion(String(mealId))).toBeUndefined();
    });

    test("覚えた答えを別の量に直すと、覚えたことを取り消すこと", async () => {
      await push(answerAmountQuestionWrite(String(mealIds[1]), 150));

      expect(await readNotes()).toEqual([]);
      expect(await readQuestion(String(mealIds[1]))).not.toHaveProperty("rememberedNoteId");
    });

    test("元に戻したあとは、また同じ量を答えても覚え直さないこと", async () => {
      const [note] = await readNotes();
      await push(deletePersonalNoteWrite(String(note?.id)));

      await recordMealsOnSeparateDays([300, 300]);

      expect(await readNotes()).toEqual([]);
    });

    test("元に戻したあとは、答えを変えて戻しても覚え直さないこと", async () => {
      const [note] = await readNotes();
      await push(deletePersonalNoteWrite(String(note?.id)));

      await push(answerAmountQuestionWrite(String(mealIds[1]), 150));
      await push(answerAmountQuestionWrite(String(mealIds[1]), 300));

      expect(await readNotes()).toEqual([]);
    });

    test("元に戻してから食事を消しても、覚え直さないこと", async () => {
      const [note] = await readNotes();
      await push(deletePersonalNoteWrite(String(note?.id)));
      await push(deleteMealWrite(String(mealIds[1])));

      await recordMealsOnSeparateDays([300]);

      expect(await readNotes()).toEqual([]);
    });

    test("覚えた文を書き直してあれば、答えを変えて戻しても2つ目を足さないこと", async () => {
      const [note] = await readNotes();
      const body = "丼やカレーのご飯は 320 g";
      await push(updatePersonalNoteWrite({ id: String(note?.id), body }));

      await push(answerAmountQuestionWrite(String(mealIds[1]), 150));
      await push(answerAmountQuestionWrite(String(mealIds[1]), 300));

      expect((await readNotes()).map((remembered) => remembered.body)).toEqual([body]);
    });

    test("自分で直した別の量が続けば、その量を覚えること", async () => {
      await push(answerAmountQuestionWrite(String(mealIds[1]), 150));

      await recordMealsOnSeparateDays([150]);

      expect((await readNotes()).map(({ body }) => body)).toEqual(["丼やカレーのご飯は 150 g"]);
    });
  });

  test("違う量を答えたら、覚えないこと", async () => {
    await recordMealsOnSeparateDays([300, 200]);

    expect(await readNotes()).toEqual([]);
  });

  test("「会話から覚える」がオフなら、同じ量が続いても覚えないこと", async () => {
    await push(updatePersonalNoteReadingSettingWrite(false));

    await recordMealsOnSeparateDays([300, 300]);

    expect(await readNotes()).toEqual([]);
  });
});

const oyakodon = {
  name: "親子丼",
  quantity: 1,
  unit: "杯",
  ingredients: [
    {
      name: "鶏もも肉",
      quantity: 80,
      unit: "g",
      edibleGrams: 80,
      foodCompositionQuery: "にわとり 若どり もも 皮なし 焼き",
      nutritionLabel: undefined,
    },
    {
      name: "ご飯",
      quantity: 200,
      unit: "g",
      edibleGrams: 200,
      foodCompositionQuery: "白米 ご飯",
      nutritionLabel: undefined,
    },
  ],
};
