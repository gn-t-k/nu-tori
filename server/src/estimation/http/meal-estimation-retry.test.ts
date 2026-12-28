import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { createDishWrite } from "../../dish/http/testing/create-dish-write";
import { deleteDishWrite } from "../../dish/http/testing/delete-dish-write";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { generateRecordId } from "../../domain/record-id";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { retryMealEstimationWrite } from "../../meal/http/testing/retry-meal-estimation-write";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { placeFreeTrialLastDay } from "../../subscription-status/http/testing/place-free-trial-last-day";
import { mockCreateEstimationProviderOk } from "../durable-object/create-estimation-provider/create-estimation-provider.mock";
import { failMealEstimation } from "./testing/fail-meal-estimation";
import { insertCountedEstimations } from "./testing/insert-counted-estimations";
import { recordPhotographedMeal } from "./testing/record-photographed-meal";
import { runEstimationAlarm } from "./testing/run-estimation-alarm";
import { useFakeClock } from "./testing/use-fake-clock";

type PushedResults = { results: { result: string; rejectionReason?: string }[] };

describe("食事の推定を手動でやり直す", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    clock = useFakeClock(Date.now() + 86_400_000);
  });

  const push = async (write: unknown) =>
    (await (await pushSyncWrites(sessionToken, { writes: [write] })).json<PushedResults>())
      .results[0];

  const retry = (mealId: string) => push(retryMealEstimationWrite(mealId));

  const pull = async (afterSequence = 0) =>
    (await pullSyncChanges(sessionToken, { afterSequence })).json<PullResult>();

  const pullStatuses = async (afterSequence = 0) =>
    (await pull(afterSequence)).changes
      .filter(({ kind }) => kind === "meal_estimation_status")
      .map(({ record }) => record);

  const countSchedules = async () =>
    (await readRows(accountId, "SELECT id FROM estimation_schedules")).length;

  describe("推定できなかった食事をやり直すとき", () => {
    let mealId: string;
    let result: Awaited<ReturnType<typeof push>>;
    beforeEach(async () => {
      mealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      await enableUsageEventSending(accountId);
      clock.advance(7_200_000);
      result = await retry(mealId);
    });

    test("受け付けて、推定し直していると届くこと", async () => {
      expect({ result: result?.result, statuses: await pullStatuses() }).toEqual({
        result: "applied",
        statuses: [{ mealId, status: "estimating", retry: "retrying" }],
      });
    });

    describe("提供元が料理ありで答えたとき", () => {
      let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
      beforeEach(async () => {
        captureSpy = mockPostHogCaptureEndpointOk();
        mockCreateEstimationProviderOk();
        clock.advance(5_000);
        await runEstimationAlarm(accountId);
      });

      test("推定できたになり、料理が届くこと", async () => {
        expect({
          statuses: await pullStatuses(),
          dishes: (await pull()).changes
            .filter(({ kind }) => kind === "dish")
            .map(({ record }) => record["name"]),
        }).toEqual({
          statuses: [{ mealId, status: "estimated" }],
          dishes: ["親子丼", "緑茶"],
        });
      });

      test("終えるまでの秒数を、やり直しを受け取った時刻から測ること", () => {
        expect(
          readPostHogCapturedEvents(captureSpy)
            .filter(({ event }) => event === "estimation_ended")
            .map(({ properties }) => properties["seconds_from_received_to_ended"]),
        ).toEqual([5]);
      });

      test("1日の推定の回数に2回と数えること", async () => {
        expect(await readRows(accountId, "SELECT id FROM estimations")).toHaveLength(2);
      });
    });

    describe("推定し直しているあいだに、別の端末からもう一度やり直しが届いたとき", () => {
      let sequenceBeforeRetry: number;
      let secondResult: Awaited<ReturnType<typeof push>>;
      beforeEach(async () => {
        sequenceBeforeRetry = (await pull()).nextAfterSequence;
        secondResult = await retry(mealId);
      });

      test("二重に推定せず、今の状態を届け直すこと", async () => {
        expect({
          result: secondResult?.result,
          statuses: await pullStatuses(sequenceBeforeRetry),
          schedules: await countSchedules(),
        }).toEqual({
          result: "applied",
          statuses: [{ mealId, status: "estimating", retry: "retrying" }],
          schedules: 2,
        });
      });
    });
  });

  describe("10分のうちに3回やり直したとき", () => {
    let mealId: string;
    let sequenceBeforeRetry: number;
    let retryableAt: number;
    beforeEach(async () => {
      mealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      retryableAt = Date.now() + 600_000;
      for (let count = 0; count < 3; count += 1) {
        await retry(mealId);
        await failMealEstimation(accountId, clock);
      }
      sequenceBeforeRetry = (await pull()).nextAfterSequence;
    });

    test("またやり直せるようになる時刻が、推定できなかったと一緒に届くこと", async () => {
      expect(await pullStatuses()).toEqual([
        { mealId, status: "failed", retry: "available", retryableAt },
      ]);
    });

    test("4回目を断り、やり直せる推定できなかったを届け直すこと", async () => {
      const result = await retry(mealId);
      expect({
        result: result?.result,
        reason: result?.rejectionReason,
        statuses: await pullStatuses(sequenceBeforeRetry),
        schedules: await countSchedules(),
      }).toEqual({
        result: "rejected",
        reason: "retried_too_often",
        statuses: [{ mealId, status: "failed", retry: "available", retryableAt }],
        schedules: 4,
      });
    });

    test("ほかの食事のやり直しは受け付けること", async () => {
      const otherMealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      expect((await retry(otherMealId))?.result).toBe("applied");
    });

    test("はじめのやり直しから10分たつと、また受け付けること", async () => {
      clock.advance(600_000 - 3 * 45_000);
      await retry(mealId);
      expect(await pullStatuses()).toEqual([{ mealId, status: "estimating", retry: "retrying" }]);
    });
  });

  describe("その日の推定が 15 回に達しているとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      const today = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
      await insertCountedEstimations(accountId, today, 15);
      await retry(mealId);
      await runEstimationAlarm(accountId);
    });

    test("翌日に推定にすること", async () => {
      expect(await pullStatuses()).toEqual([{ mealId, status: "deferred_to_next_day" }]);
    });
  });

  describe("サブスクリプションが切れているとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      const today = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
      await placeFreeTrialLastDay(accountId, addDays(today, -10));
      await retry(mealId);
      await runEstimationAlarm(accountId);
    });

    test("サブスクリプションを待っているにすること", async () => {
      expect(await pullStatuses()).toEqual([{ mealId, status: "awaiting_subscription" }]);
    });
  });

  describe("推定できなかった食事に、料理を足したとき", () => {
    let mealId: string;
    let dishId: string;
    let sequenceBeforeDish: number;
    beforeEach(async () => {
      mealId = await recordPhotographedMeal(sessionToken);
      await failMealEstimation(accountId, clock);
      sequenceBeforeDish = (await pull()).nextAfterSequence;
      dishId = generateRecordId();
      await push(createDishWrite(mealId, { dishId }));
    });

    test("やり直せない推定できなかったが届くこと", async () => {
      expect(await pullStatuses(sequenceBeforeDish)).toEqual([{ mealId, status: "failed" }]);
    });

    test("やり直しを送っても、推定せずに今の状態を届け直すこと", async () => {
      const { nextAfterSequence } = await pull();
      const schedules = await countSchedules();
      const result = await retry(mealId);
      expect({
        result: result?.result,
        statuses: await pullStatuses(nextAfterSequence),
        addedSchedules: (await countSchedules()) - schedules,
      }).toEqual({
        result: "applied",
        statuses: [{ mealId, status: "failed" }],
        addedSchedules: 0,
      });
    });

    test("その料理を消すと、またやり直せると届くこと", async () => {
      const { nextAfterSequence } = await pull();
      await push(deleteDishWrite(dishId));
      expect(await pullStatuses(nextAfterSequence)).toEqual([
        { mealId, status: "failed", retry: "available" },
      ]);
    });
  });

  describe("写真が届かないまま期限を過ぎた食事をやり直すとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mealId = generateRecordId();
      await push(createMealWrite({ meal: { id: mealId } }));
      clock.advance(30 * 86_400_000);
      await runEstimationAlarm(accountId);
      await retry(mealId);
    });

    test("やり直せない推定できなかったのままで、予定を作らないこと", async () => {
      expect({ statuses: await pullStatuses(), schedules: await countSchedules() }).toEqual({
        statuses: [{ mealId, status: "failed" }],
        schedules: 0,
      });
    });
  });

  describe("消した食事をやり直すとき", () => {
    test("削除を勝たせること", async () => {
      const mealId = await recordPhotographedMeal(sessionToken);
      await push(deleteMealWrite(mealId));
      expect((await retry(mealId))?.result).toBe("ignored_tombstone");
    });
  });

  describe("無い食事をやり直すとき", () => {
    test("記録が無いとして受け付けないこと", async () => {
      expect(await retry(generateRecordId())).toMatchObject({
        result: "rejected",
        rejectionReason: "record_not_found",
      });
    });
  });
});
