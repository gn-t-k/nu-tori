import { generateRecordId } from "../../domain/record-id";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { usualMealTimesRecordId } from "../domain/usual-meal-times-record-id";
import { beforeEach, describe, expect, test } from "vitest";

describe("いつもの食事の時刻の同期", () => {
  let sessionToken: string;
  let lunchAt: (daysAgo: number, time: string) => ReturnType<typeof createMealWrite>;
  let push: (writes: unknown[]) => Promise<void>;
  let pullUsualMealTimes: () => Promise<Pick<PullResult["changes"][number], "kind" | "record">[]>;

  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ sessionToken } = await signInTestAccount(generateRecordId()));
    const today = computeCalendarDayInTimeZone(
      new Date(Date.now() + 60 * millisecondsPerDay),
      "Asia/Tokyo",
    );
    const clock = useFakeClock(Date.parse(`${today}T14:00:00+09:00`));
    lunchAt = (daysAgo, time) =>
      createMealWrite({
        meal: {
          eatenAt: Date.parse(`${today}T${time}:00+09:00`) - daysAgo * millisecondsPerDay,
        },
      });
    push = async (writes) => {
      clock.advance(1000);
      const response = await pushSyncWrites(sessionToken, { writes });
      if (response.status !== 200) {
        throw new Error(`前提: 送る要求が 200 を返す（${response.status}）`);
      }
    };
    pullUsualMealTimes = async () =>
      (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
        .filter(
          ({ recordId, kind }) =>
            recordId === usualMealTimesRecordId && kind.startsWith("usual_meal_times"),
        )
        .map(({ kind, record }) => ({ kind, record }));
  });

  test("昼の記録が2日だけなら、無いことが届くこと", async () => {
    await push([lunchAt(2, "12:00"), lunchAt(1, "12:10")]);
    expect(await pullUsualMealTimes()).toEqual([{ kind: "usual_meal_times_absence", record: {} }]);
  });

  describe("昼の記録が3日そろったとき", () => {
    let latest: ReturnType<typeof createMealWrite>;
    beforeEach(async () => {
      latest = lunchAt(0, "13:00");
      await push([lunchAt(2, "12:00"), lunchAt(1, "12:10"), latest]);
    });

    test("学んだ時刻と、数える時間帯が届くこと", async () => {
      expect(await pullUsualMealTimes()).toEqual([
        {
          kind: "usual_meal_times",
          record: {
            times: [
              {
                slot: "lunch",
                minuteOfDay: 12 * 60 + 10,
                slotStartMinuteOfDay: 10 * 60 + 30,
                slotEndMinuteOfDay: 15 * 60,
              },
            ],
          },
        },
      ]);
    });

    test("食事を消して2日に減ると、無いことが届くこと", async () => {
      await push([deleteMealWrite(String(latest.meal["id"]))]);
      expect(await pullUsualMealTimes()).toEqual([
        { kind: "usual_meal_times_absence", record: {} },
      ]);
    });
  });
});
