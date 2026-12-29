import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { R } from "@praha/byethrow";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { updateMealFeedbackSettingWrite } from "../../account-settings/http/testing/update-meal-feedback-setting-write";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { LlmCallError } from "../../domain/llm-call-error";
import { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import { generateRecordId } from "../../domain/record-id";
import { durableObjectTables } from "../../durable-object/durable-object-tables";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { durableObjectFactory } from "../../durable-object/testing/durable-object-factory";
import type { IdentifiedDishes } from "../../estimation/domain/estimation-provider";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { failMealEstimation } from "../../estimation/http/testing/fail-meal-estimation";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { putMealPhoto } from "../../http/meal-photo-routes/testing/put-meal-photo";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { updateIngredientWrite } from "../../ingredient/http/testing/update-ingredient-write";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { retryMealEstimationWrite } from "../../meal/http/testing/retry-meal-estimation-write";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { createPersonalNoteWrite } from "../../personal-note/http/testing/create-personal-note-write";
import { placeFreeTrialLastDay } from "../../subscription-status/http/testing/place-free-trial-last-day";
import { mockDecideMealFeedbackError } from "../domain/decide-meal-feedback/decide-meal-feedback.mock";
import {
  mockCreateMealFeedbackProviderError,
  mockCreateMealFeedbackProviderOk,
} from "../durable-object/create-meal-feedback-provider/create-meal-feedback-provider.mock";

const ingredient = (
  name: string,
  [energyKcal, protein, fat, carbohydrate]: readonly [number, number, number, number],
): IdentifiedDishes["dishes"][number]["ingredients"][number] => ({
  name,
  quantity: 100,
  unit: "g",
  edibleGrams: 100,
  foodCompositionQuery: name,
  nutritionLabel: {
    basisGrams: 100,
    basisGramsEstimated: false,
    nutrients: {
      energy_kcal: energyKcal,
      protein_g: protein,
      fat_g: fat,
      carbohydrate_g: carbohydrate,
    },
  },
});

const oyakodon: IdentifiedDishes = {
  dishes: [
    {
      name: "親子丼",
      quantity: 1,
      unit: "杯",
      ingredients: [
        ingredient("ごはん", [400, 6, 1, 90]),
        ingredient("鶏もも肉", [280, 24, 17, 4]),
      ],
    },
  ],
};

const toast: IdentifiedDishes = {
  dishes: [
    {
      name: "トースト",
      quantity: 1,
      unit: "枚",
      ingredients: [ingredient("食パン", [230, 6, 9, 31])],
    },
  ],
};

const appVersion = "1.4.0";

describe("食後のフィードバックを作る", () => {
  let accountId: string;
  let sessionToken: string;
  let today: string;
  let clock: ReturnType<typeof useFakeClock>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    today = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 1);
    clock = useFakeClock(Date.parse(`${today}T12:30:00+09:00`));
    mockCreateEstimationProviderOk({ identifiedDishes: oyakodon });
  });

  const push = (writes: unknown[], clientState: Record<string, unknown> = { appVersion }) =>
    pushSyncWrites(sessionToken, { writes, clientState });

  const recordMeal = async (
    options: { meal?: Record<string, unknown>; clientState?: Record<string, unknown> } = {},
  ) => {
    const mealId = generateRecordId();
    const photoId = generateRecordId();
    await push(
      [createMealWrite({ meal: { id: mealId, photos: [{ id: photoId }], ...options.meal } })],
      options.clientState,
    );
    await putMealPhoto(sessionToken, photoId);
    return mealId;
  };

  const recordAfterEatingTwice = async (firstDaysAgo: number) => {
    for (const daysAgo of [firstDaysAgo, 1]) {
      const eatenAt = Date.parse(`${addDays(today, -daysAgo)}T12:00:00+09:00`);
      await recordMeal({ meal: { eatenAt, sentAt: eatenAt } });
    }
    await runEstimationAlarm(accountId);
    mockCreateEstimationProviderOk({ identifiedDishes: toast });
    await recordMeal();
    await runEstimationAlarm(accountId);
  };

  const pullRecordChanges = async () =>
    (
      await (
        await pullSyncChanges(sessionToken, { clientState: { appVersion } })
      ).json<PullResult>()
    ).changes;

  const pullFeedbacks = async () =>
    (await pullRecordChanges())
      .filter(({ kind }) => kind === "meal_feedback")
      .map(({ record }) => record);

  // 無料体験の終わりのような、先の日のアラームは数えない
  const hasAlarmWithinHour = () =>
    runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const alarmAt = await state.storage.getAlarm();
      return alarmAt !== null && alarmAt <= Date.now() + 3_600_000;
    });

  const createDailyGuide = (guide: { energyKcal: number; proteinG?: number }) =>
    runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
      const goal = await factory.goals.create({ startedOn: today });
      await factory.dailyGuides.create({ goalId: goal.id, effectiveOn: today, ...guide });
    });

  describe("推定できなかった食事をやり直して、推定できたとき", () => {
    let mealId: string;
    let feedbacksBeforeRetry: unknown[];
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({ body: "ごはんが6割くらいです。" });
      mealId = await recordMeal();
      await failMealEstimation(accountId, clock);
      feedbacksBeforeRetry = await pullFeedbacks();
      await push([retryMealEstimationWrite(mealId)]);
      mockCreateEstimationProviderOk({ identifiedDishes: oyakodon });
      await runEstimationAlarm(accountId);
    });

    test("失敗したときには出さず、推定できたあとにひとことが届くこと", async () => {
      expect({ before: feedbacksBeforeRetry, after: await pullFeedbacks() }).toEqual({
        before: [],
        after: [{ mealId, body: "ごはんが6割くらいです。", asksSetting: true }],
      });
    });
  });

  describe("食事の推定が終わったとき", () => {
    let mealId: string;
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderOk({ body: " ごはんが6割くらいです。\n" });
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      mealId = await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("ひとことが届き、最初なので設定を聞くこと", async () => {
      expect(await pullFeedbacks()).toEqual([
        { mealId, body: "ごはんが6割くらいです。", asksSetting: true },
      ]);
    });

    test("提供元に、記録から出した材料を渡すこと", () => {
      expect(writeFeedback.mock.calls.map(([request]) => request)).toEqual([
        {
          meal: {
            slot: "昼",
            dishes: [
              {
                name: "親子丼",
                mainIngredients: ["ごはん", "鶏もも肉"],
                nutrition: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
              },
            ],
          },
          earlierMealsToday: [],
          unrecordedSlots: ["朝"],
          pastMeals: [],
          dayTotal: { energyKcal: 680, protein: 30, fat: 18, carbohydrate: 94 },
          guide: undefined,
          upcoming: { slots: ["夜"], energy: undefined, usualDishes: [] },
          personalNotes: [],
          recentBodiesNewestFirst: [],
          priority: undefined,
        },
      ]);
    });

    test("先に伝えることが無ければ、知りたいことに合わせて書いたと残すこと", async () => {
      expect(await readRows(accountId, "SELECT meal_id, topic FROM meal_feedback_topics")).toEqual([
        { meal_id: mealId, topic: "interest" },
      ]);
    });

    test("先に伝えたことと本文を含めず、結果と使ったトークンを利用の出来事で送ること", () => {
      expect(
        readPostHogCapturedEvents(captureSpy).filter(
          ({ event }) => event === "meal_feedback_ended",
        ),
      ).toEqual([
        {
          event: "meal_feedback_ended",
          distinct_id: accountId,
          properties: {
            result: "written",
            input_tokens: 900,
            output_tokens: 60,
            $geoip_disable: true,
          },
        },
      ]);
    });

    test("すぐ動くアラームを張り直さないこと", async () => {
      expect(await hasAlarmWithinHour()).toBe(false);
    });

    describe("次の食事を記録したとき", () => {
      let nextMealId: string;
      beforeEach(async () => {
        clock.advance(60_000);
        nextMealId = await recordMeal();
        await runEstimationAlarm(accountId);
      });

      test("前の食事には作り直さず、次の食事のひとことでは設定を聞かないこと", async () => {
        expect(await pullFeedbacks()).toEqual([
          { mealId, body: "ごはんが6割くらいです。", asksSetting: true },
          { mealId: nextMealId, body: "ごはんが6割くらいです。", asksSetting: false },
        ]);
      });

      test("前のひとことを、最近出したものとして提供元に渡すこと", () => {
        expect(writeFeedback.mock.lastCall?.[0].recentBodiesNewestFirst).toEqual([
          "ごはんが6割くらいです。",
        ]);
      });
    });
  });

  describe("覚えていることがあるとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    let createEstimationProvider: ReturnType<typeof mockCreateEstimationProviderOk>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderOk();
      createEstimationProvider = mockCreateEstimationProviderOk({ identifiedDishes: oyakodon });
      await push([createPersonalNoteWrite({ id: generateRecordId(), body: "ご飯はいつも玄米" })]);
      await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("食事の推定と食後のフィードバックの提供元に渡すこと", () => {
      const [provider] = createEstimationProvider.mock.results.map(({ value }) => value);
      expect(vi.mocked(provider.identifyDishes).mock.lastCall?.[0].personalNotes).toEqual([
        "ご飯はいつも玄米",
      ]);
      expect(writeFeedback.mock.lastCall?.[0].personalNotes).toEqual(["ご飯はいつも玄米"]);
    });
  });

  describe("昼までで、夜に使える分が少なくなったとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderOk();
      await createDailyGuide({ energyKcal: 800 });
      await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("先に伝えることとして提供元に渡し、その種類を残すこと", async () => {
      expect({
        priorities: writeFeedback.mock.calls.map(([{ priority }]) => priority),
        topics: await readRows(accountId, "SELECT topic FROM meal_feedback_topics"),
      }).toEqual({
        priorities: [{ type: "little_energy_left", remainingKcal: 120, usualDinnerKcal: 280 }],
        topics: [{ topic: "little_energy_left" }],
      });
    });
  });

  describe("出さない条件にあたるとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    beforeEach(() => {
      writeFeedback = mockCreateMealFeedbackProviderOk();
    });

    const countWritten = async () => ({
      calls: writeFeedback.mock.calls.length,
      feedbacks: (await pullFeedbacks()).length,
    });

    test("設定がオフなら、提供元を呼ばないこと", async () => {
      await push([updateMealFeedbackSettingWrite(false)]);
      await recordMeal();
      await runEstimationAlarm(accountId);

      expect(await countWritten()).toEqual({ calls: 0, feedbacks: 0 });
    });

    test("ひとことを出せない版のアプリなら、提供元を呼ばないこと", async () => {
      await recordMeal({ clientState: { appVersion: "1.3.0" } });
      await runEstimationAlarm(accountId);

      expect(await countWritten()).toEqual({ calls: 0, feedbacks: 0 });
    });

    test("送ってから1時間を過ぎて推定が終わったら、提供元を呼ばないこと", async () => {
      await recordMeal({ meal: { sentAt: Date.now() - 3_660_000 } });
      await runEstimationAlarm(accountId);

      expect(await countWritten()).toEqual({ calls: 0, feedbacks: 0 });
    });

    test("昨日の食事をあとから記録したら、提供元を呼ばないこと", async () => {
      await recordMeal({ meal: { eatenAt: Date.now() - 86_400_000 + 60_000 } });
      await runEstimationAlarm(accountId);

      expect(await countWritten()).toEqual({ calls: 0, feedbacks: 0 });
    });

    test("推定が終わったあとにサブスクリプションが切れていたら、提供元を呼ばないこと", async () => {
      await recordMeal({ clientState: { appVersion: "1.3.0" } });
      await runEstimationAlarm(accountId);
      await placeFreeTrialLastDay(accountId, addDays(today, -10));
      await push([]);
      await runEstimationAlarm(accountId);

      expect(await countWritten()).toEqual({ calls: 0, feedbacks: 0 });
    });
  });

  describe("設定をオフにしたあと、オンに戻したとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({ body: "ひとこと" });
      await push([updateMealFeedbackSettingWrite(false)]);
      mealId = await recordMeal();
      await runEstimationAlarm(accountId);
      await push([updateMealFeedbackSettingWrite(true)]);
      await runEstimationAlarm(accountId);
    });

    test("1時間以内の食事に出し、答えのある設定は聞かないこと", async () => {
      expect(await pullFeedbacks()).toEqual([{ mealId, body: "ひとこと", asksSetting: false }]);
    });
  });

  describe("提供元が2回とも失敗したとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderError>;
    let mealId: string;
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderError(
        new LlmCallError({ errorType: "overloaded_error" }),
      );
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      mealId = await recordMeal();
      const deletedPhotoMealId = await recordMeal();
      await push([deleteMealWrite(deletedPhotoMealId)]);
      await runEstimationAlarm(accountId);
    });

    test("何も届かず、後ろの仕事が消した食事の写真を片付けること", async () => {
      expect({
        feedbacks: await pullFeedbacks(),
        photos: (await env.PHOTOS.list({ prefix: accountId })).objects.length,
      }).toEqual({ feedbacks: [], photos: 1 });
    });

    test("失敗の種類を利用の出来事で送ること", () => {
      expect(
        readPostHogCapturedEvents(captureSpy)
          .filter(({ event }) => event === "meal_feedback_ended")
          .map(({ properties }) => properties),
      ).toEqual([
        {
          result: "provider_error",
          provider_error_type: "overloaded_error",
          $geoip_disable: true,
        },
      ]);
    });

    test("2回で諦めて、すぐ動くアラームも張らないこと", async () => {
      await push([]);

      expect({
        hasAlarm: await hasAlarmWithinHour(),
        calls: writeFeedback.mock.calls.length,
        decisions: await readRows(accountId, "SELECT meal_id FROM meal_feedback_decisions"),
      }).toEqual({ hasAlarm: false, calls: 2, decisions: [{ meal_id: mealId }] });
    });
  });

  describe("伝えることを決める処理がエラーを投げたとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk();
      mockDecideMealFeedbackError();
      mealId = await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("出さないと決めて、すぐ動くアラームを張り直さないこと", async () => {
      expect({
        hasAlarm: await hasAlarmWithinHour(),
        decisions: await readRows(accountId, "SELECT meal_id FROM meal_feedback_decisions"),
        topics: await readRows(accountId, "SELECT meal_id FROM meal_feedback_topics"),
      }).toEqual({ hasAlarm: false, decisions: [{ meal_id: mealId }], topics: [] });
    });
  });

  describe("1回目が失敗し、2回目が書けたとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({
        firstResult: R.fail(new LlmCallError({ errorType: "overloaded_error" })),
        body: "書き直したひとこと",
      });
      mealId = await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("書けたひとことが届くこと", async () => {
      expect(await pullFeedbacks()).toEqual([
        { mealId, body: "書き直したひとこと", asksSetting: true },
      ]);
    });
  });

  describe("1回目が長すぎ、2回目が200字ちょうどのとき", () => {
    let mealId: string;
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({
        firstResult: R.succeed({ body: "あ".repeat(201) }),
        body: "𠮷".repeat(200),
      });
      await enableUsageEventSending(accountId);
      captureSpy = mockPostHogCaptureEndpointOk();
      mealId = await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("2回目のひとことが届き、2回分のトークンを利用の出来事で送ること", async () => {
      expect({
        feedbacks: await pullFeedbacks(),
        events: readPostHogCapturedEvents(captureSpy)
          .filter(({ event }) => event === "meal_feedback_ended")
          .map(({ properties }) => properties),
      }).toEqual({
        feedbacks: [{ mealId, body: "𠮷".repeat(200), asksSetting: true }],
        events: [
          { result: "written", input_tokens: 1800, output_tokens: 120, $geoip_disable: true },
        ],
      });
    });
  });

  describe("2回とも空の応答のとき", () => {
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({ body: " \n" });
      await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("何も届かず、聞いたことにもせず、すぐ動くアラームも張らないこと", async () => {
      expect({
        feedbacks: await pullFeedbacks(),
        questions: await readRows(accountId, "SELECT meal_id FROM meal_feedback_setting_questions"),
        hasAlarm: await hasAlarmWithinHour(),
      }).toEqual({ feedbacks: [], questions: [], hasAlarm: false });
    });
  });

  describe("要求の形の誤りで失敗したとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderError>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderError(
        new LlmCallBadRequestError({ errorType: "invalid_request_error" }),
      );
      await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("書き直させないこと", () => {
      expect(writeFeedback).toHaveBeenCalledTimes(1);
    });
  });

  describe("時間切れで失敗したとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderError>;
    beforeEach(async () => {
      writeFeedback = mockCreateMealFeedbackProviderError(new LlmCallTimedOutError());
      await recordMeal();
      await runEstimationAlarm(accountId);
    });

    test("書き直させないこと", () => {
      expect(writeFeedback).toHaveBeenCalledTimes(1);
    });
  });

  describe("提供元を呼んでいる間に", () => {
    let mealId: string;
    let finishWriting: () => void;
    let alarm: Promise<unknown>;
    beforeEach(async () => {
      const waiting = Promise.withResolvers<void>();
      finishWriting = waiting.resolve;
      const writeFeedback = mockCreateMealFeedbackProviderOk({
        beforeReply: () => waiting.promise,
      });
      mealId = await recordMeal();
      alarm = runEstimationAlarm(accountId);
      await vi.waitUntil(() => writeFeedback.mock.calls.length > 0);
    });

    test("食事が消えたら、ひとことを書かないこと", async () => {
      await push([deleteMealWrite(mealId)]);
      finishWriting();
      await alarm;

      expect(await readRows(accountId, "SELECT meal_id FROM meal_feedbacks")).toEqual([]);
    });

    test("設定をオフにしたら、ひとことを書かないこと", async () => {
      await push([updateMealFeedbackSettingWrite(false)]);
      finishWriting();
      await alarm;

      expect(await pullFeedbacks()).toEqual([]);
    });

    test("材料の量を直したら、ひとことを書かないこと", async () => {
      const rice = (await pullRecordChanges()).find(({ record }) => record["name"] === "ごはん");
      await push([updateIngredientWrite(rice?.recordId ?? "", 50)]);
      finishWriting();
      await alarm;

      expect(await pullFeedbacks()).toEqual([]);
    });

    test("より後に食べた食事を送ったら、前の食事のひとことを書かないこと", async () => {
      clock.advance(1000);
      await recordMeal({ meal: { eatenAt: Date.now() } });
      finishWriting();
      await alarm;

      expect((await pullFeedbacks()).map((feedback) => feedback["mealId"])).not.toContain(mealId);
    });
  });

  describe("より後の食事の写真がまだ届いていないとき", () => {
    let lunchId: string;
    let laterPhotoId: string;
    beforeEach(async () => {
      mockCreateMealFeedbackProviderOk({ body: "ひとこと" });
      lunchId = await recordMeal();
      laterPhotoId = generateRecordId();
      clock.advance(60_000);
      await push([createMealWrite({ meal: { photos: [{ id: laterPhotoId }] } })]);
      await runEstimationAlarm(accountId);
    });

    test("前の食事に出さず、すぐ動くアラームも張らないこと", async () => {
      expect({ feedbacks: await pullFeedbacks(), hasAlarm: await hasAlarmWithinHour() }).toEqual({
        feedbacks: [],
        hasAlarm: false,
      });
    });

    describe("その写真に食べ物が無いと分かったとき", () => {
      beforeEach(async () => {
        mockCreateEstimationProviderOk({ identifiedDishes: { dishes: [] } });
        await putMealPhoto(sessionToken, laterPhotoId);
        await runEstimationAlarm(accountId);
      });

      test("前の食事に出すこと", async () => {
        expect(await pullFeedbacks()).toEqual([
          { mealId: lunchId, body: "ひとこと", asksSetting: true },
        ]);
      });
    });
  });

  describe("昨日も食べた料理があり、違う料理を記録したとき", () => {
    let writeFeedback: ReturnType<typeof mockCreateMealFeedbackProviderOk>;
    beforeEach(() => {
      writeFeedback = mockCreateMealFeedbackProviderOk();
    });

    test("1回目が14日前なら、いつもの料理として渡すこと", async () => {
      await recordAfterEatingTwice(14);

      expect(
        writeFeedback.mock.lastCall?.[0].upcoming?.usualDishes.map(({ name }) => name),
      ).toEqual(["親子丼"]);
    });

    test("1回目が15日前なら、いつもの料理としないこと", async () => {
      await recordAfterEatingTwice(15);

      expect(writeFeedback.mock.lastCall?.[0].upcoming?.usualDishes).toEqual([]);
    });
  });
});
