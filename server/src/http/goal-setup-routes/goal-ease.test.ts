import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { computeStartOfWeek } from "../../domain/compute-start-of-week";
import { generateRecordId } from "../../domain/record-id";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { markTestUser } from "../../subscription-status/http/testing/mark-test-user";
import { recordMealEnergies } from "../../weekly-review/http/testing/record-meal-energies";
import { enableUsageEventSending } from "../sync-routes/testing/enable-usage-event-sending";
import { pullSyncChanges, type PullResult } from "../sync-routes/testing/pull-sync-changes";
import { readRows } from "../sync-routes/testing/read-rows";
import { signInTestAccount } from "../testing";
import { postGoalSetup } from "./testing/post-goal-setup";
import { recordDailyWeights } from "./testing/record-daily-weights";

type Change = { kind: string; recordId: string; record: Record<string, unknown> };
type RestOption = {
  days: number;
  resumesOn: string;
  deadlineOn: string;
  dailyGuide: Record<string, number>;
};
type EaseOptions = {
  startedOn: string;
  currentGoal?: {
    direction: string;
    targetWeightKg: number;
    deadlineOn: string;
    dailyGuide: Record<string, number>;
  };
  rests: RestOption[];
  slowerPace?: { targetWeightKg: number; deadlineOn: string; dailyGuide: Record<string, number> };
};
type RestStart = { status: string; changes?: Change[]; options?: EaseOptions };
type Rest = { id: string; startedOn: string; resumesOn: string };

const ordinaryGuide = { energyKcal: 2000, proteinG: 105, fatG: 55, carbohydrateG: 270 };
const restGuide = { energyKcal: 2400, proteinG: 105, fatG: 65, carbohydrateG: 350 };

describe("きついときに、目標を休むかペースをゆるめる要求", () => {
  let accountId: string;
  let sessionToken: string;
  let monday: string;
  let moveTo: (calendarDay: string) => void;
  let decideGoal: (daysToDeadline: number, direction?: "lose" | "gain") => Promise<Change[]>;
  let readOptions: () => Promise<EaseOptions>;
  let startRest: (days: 7 | 14, overrides?: Record<string, unknown>) => Promise<Response>;
  let endRest: (restId: string) => Promise<Response>;
  let pullGoal: () => Promise<Record<string, unknown> | undefined>;
  let countRestRows: () => Promise<unknown>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId(), {
      timeZone: "Asia/Tokyo",
    }));
    await markTestUser(accountId);
    monday = addDays(computeStartOfWeek(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo")), 7);
    moveTo = (calendarDay) => {
      vi.setSystemTime(Date.parse(`${calendarDay}T12:00:00+09:00`));
    };
    useFakeClock(Date.now());
    moveTo(monday);
    const windowDays = Array.from({ length: 28 }, (_, index) => addDays(monday, index - 28));
    await recordDailyWeights(sessionToken, windowDays, 70);

    decideGoal = async (daysToDeadline, direction = "lose") => {
      const plan = { direction, deadlineOn: addDays(monday, daysToDeadline) };
      const situation = {
        preUseEnergyIntakes: windowDays.map((calendarDay) => ({ calendarDay, kcal: 2400 })),
      };
      const proposals = await (
        await postGoalSetup(sessionToken, "proposals", { ...situation, plan })
      ).json<{
        startedOn: string;
        proposals: { pace: string; targetWeightKg: number; dailyGuide: object }[];
      }>();
      const standard = proposals.proposals.find(({ pace }) => pace === "standard");
      const decided = await (
        await postGoalSetup(sessionToken, "decisions", {
          ...situation,
          requestId: generateRecordId(),
          startedOn: proposals.startedOn,
          choice: { type: "proposal", pace: "standard", ...plan },
          shown: {
            targetWeightKg: standard?.targetWeightKg,
            dailyGuide: standard?.dailyGuide,
          },
          rejectedCustomTargetWeightCount: 0,
        })
      ).json<{ status: string; changes: Change[] }>();
      if (decided.status !== "decided") {
        throw new Error(`目標を決められなかった: ${JSON.stringify(decided)}`);
      }
      return decided.changes;
    };
    readOptions = async () =>
      (await postGoalSetup(sessionToken, "ease-options", {})).json<EaseOptions>();
    startRest = async (days, overrides) => {
      const { startedOn, rests } = await readOptions();
      const option = rests.find((rest) => rest.days === days);
      return postGoalSetup(sessionToken, "rests", {
        requestId: generateRecordId(),
        startedOn,
        days,
        shown: {
          deadlineOn: option?.deadlineOn ?? addDays(startedOn, 30),
          dailyGuide: option?.dailyGuide ?? restGuide,
        },
        ...overrides,
      });
    };
    endRest = async (restId) => postGoalSetup(sessionToken, "rest-endings", { restId });
    pullGoal = async () =>
      (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
        .filter(({ kind }) => kind === "goal")
        .at(-1)?.record;
    countRestRows = async () =>
      readRows(
        accountId,
        "SELECT (SELECT count(*) FROM goal_rests) AS rests, (SELECT count(*) FROM goal_rest_endings) AS endings",
      );
  });

  const findRest = (goal: Record<string, unknown> | undefined): Rest => {
    const rest = (goal?.["rests"] as Rest[] | undefined)?.at(-1);
    if (rest === undefined) {
      throw new Error("目標に休みが無い");
    }
    return rest;
  };

  describe("期限まで90日の減量の目標を決めた日", () => {
    let goal: Change | undefined;
    beforeEach(async () => {
      [goal] = await decideGoal(90);
    });

    test("1週間と2週間の休みと、残りの日数を2倍にしたペースを、今の目標と並べて答えること", async () => {
      expect(await readOptions()).toEqual({
        startedOn: monday,
        currentGoal: {
          direction: "lose",
          targetWeightKg: 65.5,
          deadlineOn: addDays(monday, 90),
          dailyGuide: ordinaryGuide,
        },
        rests: [
          {
            days: 7,
            resumesOn: addDays(monday, 7),
            deadlineOn: addDays(monday, 97),
            dailyGuide: restGuide,
          },
          {
            days: 14,
            resumesOn: addDays(monday, 14),
            deadlineOn: addDays(monday, 104),
            dailyGuide: restGuide,
          },
        ],
        slowerPace: {
          targetWeightKg: 65.5,
          deadlineOn: addDays(monday, 181),
          dailyGuide: { energyKcal: 2200, proteinG: 105, fatG: 60, carbohydrateG: 310 },
        },
      });
    });

    test("ゆるめたペースの値を、そのまま自分で決めた目標体重として渡すと決まること", async () => {
      const { startedOn, slowerPace } = await readOptions();
      const decided = await (
        await postGoalSetup(sessionToken, "decisions", {
          requestId: generateRecordId(),
          startedOn,
          choice: {
            type: "custom",
            direction: "lose",
            deadlineOn: slowerPace?.deadlineOn,
            targetWeightKg: slowerPace?.targetWeightKg,
          },
          shown: {
            targetWeightKg: slowerPace?.targetWeightKg,
            dailyGuide: slowerPace?.dailyGuide,
          },
          rejectedCustomTargetWeightCount: 0,
        })
      ).json<{ status: string; changes: Change[] }>();

      expect(decided.status).toBe("decided");
      expect(decided.changes.map(({ record }) => record)).toMatchObject([
        { closure: { endReason: "switched" } },
        {
          targetWeightKg: 65.5,
          weightChange: { deadlineOn: addDays(monday, 181), pacePlan: "custom" },
        },
        { energyKcal: 2200 },
      ]);
    });

    describe("1週間休むと決めたとき", () => {
      let requestId: string;
      let response: Response;
      let started: RestStart;
      beforeEach(async () => {
        requestId = generateRecordId();
        response = await startRest(7, { requestId });
        started = await response.clone().json<RestStart>();
      });

      test("休みを持ち、期限が7日延びた目標の記録を返すこと", () => {
        const record = started.changes?.[0]?.record;
        expect({ status: response.status, body: started }).toEqual({
          status: 200,
          body: {
            status: "decided",
            changes: [
              {
                kind: "goal",
                recordId: goal?.recordId,
                record: {
                  ...goal?.record,
                  weightChange: { deadlineOn: addDays(monday, 97), pacePlan: "standard" },
                  rests: [
                    {
                      id: findRest(record).id,
                      startedOn: monday,
                      resumesOn: addDays(monday, 7),
                      dailyGuide: restGuide,
                    },
                  ],
                },
              },
            ],
          },
        });
      });

      test("同じ記録が同期に出ること", async () => {
        expect(await pullGoal()).toEqual(started.changes?.[0]?.record);
      });

      test("休みの最後の日まで、選べるものを答えないこと", async () => {
        moveTo(addDays(monday, 6));
        expect(await readOptions()).toEqual({ startedOn: addDays(monday, 6), rests: [] });
      });

      test("戻る日からは、また選べること", async () => {
        moveTo(addDays(monday, 7));
        expect((await readOptions()).rests.map(({ days }) => days)).toEqual([7, 14]);
      });

      test("同じ要求の ID の再送では、書かずに同じ記録を返すこと", async () => {
        const resent = await startRest(14, { requestId });
        expect(await resent.json()).toEqual(started);
        expect(await countRestRows()).toEqual([{ rests: 1, endings: 0 }]);
      });

      test("休みの最中には、もう1つ始められないこと", async () => {
        const second = await (await startRest(7)).json<RestStart>();
        expect(second).toEqual({
          status: "recalculated",
          options: { startedOn: monday, rests: [] },
        });
        expect(await countRestRows()).toEqual([{ rests: 1, endings: 0 }]);
      });

      test("3日休んで終えると、その日に戻り、期限が3日の延びになり、もう一度終えても変わらないこと", async () => {
        moveTo(addDays(monday, 3));
        const restId = findRest(started.changes?.[0]?.record).id;
        const ended = await (await endRest(restId)).json<{ changes: Change[] }>();
        moveTo(addDays(monday, 5));
        const again = await (await endRest(restId)).json<{ changes: Change[] }>();

        expect(ended.changes.map(({ record }) => record)).toMatchObject([
          {
            weightChange: { deadlineOn: addDays(monday, 93) },
            rests: [{ id: restId, startedOn: monday, resumesOn: addDays(monday, 3) }],
          },
        ]);
        expect(again).toEqual(ended);
        expect(await pullGoal()).toEqual(ended.changes[0]?.record);
        expect(await countRestRows()).toEqual([{ rests: 1, endings: 1 }]);
      });

      test("始めた日に終えると期限が元に戻り、同じ日にもう一度休めること", async () => {
        const restId = findRest(started.changes?.[0]?.record).id;
        const ended = await (await endRest(restId)).json<{ changes: Change[] }>();
        const restarted = await (await startRest(14)).json<RestStart>();

        expect(ended.changes[0]?.record["weightChange"]).toEqual(goal?.record["weightChange"]);
        expect(restarted.changes?.[0]?.record).toMatchObject({
          weightChange: { deadlineOn: addDays(monday, 104) },
          rests: [
            { id: restId, startedOn: monday, resumesOn: monday },
            { startedOn: monday, resumesOn: addDays(monday, 14) },
          ],
        });
      });

      test("終わりの日を過ぎてから終えると、書かずに今の記録を返すこと", async () => {
        moveTo(addDays(monday, 7));
        const ended = await endRest(findRest(started.changes?.[0]?.record).id);
        expect(await ended.json()).toEqual({ changes: started.changes });
        expect(await countRestRows()).toEqual([{ rests: 1, endings: 0 }]);
      });

      test("休みの途中で目標を替えると、前の目標の期限が、替えた日までの日数だけの延びになること", async () => {
        moveTo(addDays(monday, 2));
        const [closedGoal] = await decideGoal(100);
        expect(closedGoal?.record).toMatchObject({
          closure: { endedOn: addDays(monday, 2) },
          weightChange: { deadlineOn: addDays(monday, 92) },
          rests: [{ startedOn: monday, resumesOn: addDays(monday, 2) }],
        });
      });
    });

    test.for([
      {
        name: "始める日",
        override: () => ({ startedOn: addDays(monday, 1) }),
      },
      {
        name: "1日の目安",
        override: () => ({
          shown: {
            deadlineOn: addDays(monday, 97),
            dailyGuide: { ...restGuide, energyKcal: 2350 },
          },
        }),
      },
      {
        name: "期限",
        override: () => ({
          shown: { deadlineOn: addDays(monday, 96), dailyGuide: restGuide },
        }),
      },
    ])("見せていた$nameが違うと、始めずに選べるものを返すこと", async ({ override }) => {
      const options = await readOptions();
      const started = await (await startRest(7, override())).json<RestStart>();
      expect(started).toEqual({ status: "recalculated", options });
      expect(await countRestRows()).toEqual([{ rests: 0, endings: 0 }]);
    });

    test("達成したあとは、選べるものが無く、休みを始められないこと", async () => {
      const days = Array.from({ length: 14 }, (_, index) => addDays(monday, index + 1));
      moveTo(addDays(monday, 14));
      await recordDailyWeights(sessionToken, days, 55);
      expect(await readOptions()).toEqual({ startedOn: addDays(monday, 14), rests: [] });
      expect(await (await startRest(7)).json<RestStart>()).toMatchObject({
        status: "recalculated",
      });
      expect(await countRestRows()).toEqual([{ rests: 0, endings: 0 }]);
    });

    test.for([
      { daysToDeadline: 14, restDays: [7, 14] },
      { daysToDeadline: 13, restDays: [] },
    ])(
      "期限まで $daysToDeadline 日なら、選べる休みが $restDays であること",
      async ({ daysToDeadline, restDays }) => {
        moveTo(addDays(monday, 90 - daysToDeadline));
        const { currentGoal, rests } = await readOptions();
        expect({ hasGoal: currentGoal !== undefined, days: rests.map(({ days }) => days) }).toEqual(
          {
            hasGoal: true,
            days: restDays,
          },
        );
      },
    );

    test("期限まで13日では、休みを始められないこと", async () => {
      moveTo(addDays(monday, 77));
      expect(await (await startRest(7)).json<RestStart>()).toMatchObject({
        status: "recalculated",
      });
      expect(await countRestRows()).toEqual([{ rests: 0, endings: 0 }]);
    });

    test("期限の日には、選べるものが無いこと", async () => {
      moveTo(addDays(monday, 90));
      expect(await readOptions()).toEqual({ startedOn: addDays(monday, 90), rests: [] });
    });

    test.for([7, 14] as const)(
      "月曜に %i 日の休みを始めると、休みの週と終わって1週間の月曜は見直しを見送り、その次の月曜に見直すこと",
      async (days) => {
        await startRest(days);
        const recordedDays = Array.from({ length: days + 14 }, (_, index) =>
          addDays(monday, index),
        );
        await recordDailyWeights(sessionToken, recordedDays, 70);
        await recordMealEnergies(accountId, recordedDays, 2400);
        moveTo(addDays(monday, days + 14));
        await pullSyncChanges(sessionToken);

        const reviews = await readRows(
          accountId,
          "SELECT w.effective_on, d.reason FROM weekly_reviews w LEFT JOIN deferred_weekly_reviews d ON d.weekly_review_id = w.id ORDER BY w.effective_on",
        );
        const restedMondays = Array.from({ length: days / 7 + 1 }, (_, index) => ({
          effective_on: addDays(monday, (index + 1) * 7),
          reason: "goal_rest",
        }));
        expect(reviews).toEqual([
          ...restedMondays,
          { effective_on: addDays(monday, days + 14), reason: null },
        ]);
        expect(
          await readRows(accountId, "SELECT effective_on FROM daily_guides ORDER BY effective_on"),
        ).toEqual([{ effective_on: monday }, { effective_on: addDays(monday, days + 14) }]);
      },
    );

    describe("利用状況を送る設定のとき", () => {
      let fetchSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
      beforeEach(async () => {
        await enableUsageEventSending(accountId);
        fetchSpy = mockPostHogCaptureEndpointOk();
      });

      test("始めたことと終えたことを1回ずつ、体重と kcal を載せずに送ること", async () => {
        const requestId = generateRecordId();
        const started = await (await startRest(7, { requestId })).json<RestStart>();
        await startRest(7, { requestId });
        moveTo(addDays(monday, 2));
        const restId = findRest(started.changes?.[0]?.record).id;
        await endRest(restId);
        await endRest(restId);

        expect(readPostHogCapturedEvents(fetchSpy)).toEqual([
          {
            event: "goal_rest_started",
            distinct_id: accountId,
            properties: { direction: "lose", days: 7, $geoip_disable: true },
          },
          {
            event: "goal_rest_ended",
            distinct_id: accountId,
            properties: { rested_days: 2, $geoip_disable: true },
          },
        ]);
      });
    });
  });

  test("増量でも休みとゆるめたペースを答え、ゆるめると食べる量の目安が減ること", async () => {
    await decideGoal(90, "gain");
    const { currentGoal, rests, slowerPace } = await readOptions();
    expect(currentGoal).toMatchObject({ direction: "gain" });
    expect(rests.map(({ days }) => days)).toEqual([7, 14]);
    const energyKcal = slowerPace?.dailyGuide["energyKcal"];
    expect(energyKcal).toBeLessThan(currentGoal?.dailyGuide["energyKcal"] ?? 0);
    expect(energyKcal).toBeGreaterThan(2400);
  });

  test("体重が動かず、期限を延ばしても今よりきつくなるときは、ペースをゆるめることを出さず、休みだけを答えること", async () => {
    await decideGoal(90);
    await recordDailyWeights(
      sessionToken,
      Array.from({ length: 61 }, (_, index) => addDays(monday, index)),
      70,
    );
    moveTo(addDays(monday, 60));
    const { rests, slowerPace } = await readOptions();
    expect(rests.map(({ days }) => days)).toEqual([7, 14]);
    expect(slowerPace).toBeUndefined();
  });

  describe("目標が無いとき", () => {
    test("選べるものが無いこと", async () => {
      expect(await readOptions()).toEqual({ startedOn: monday, rests: [] });
    });

    test("知らない休みを終えようとすると、rest_not_found で断ること", async () => {
      mockCaptureExceptionOk();
      const response = await endRest(generateRecordId());
      expect({ status: response.status, body: await response.json() }).toEqual({
        status: 422,
        body: { code: "rest_not_found" },
      });
    });

    test.for([
      { path: "ease-options" as const, body: {} },
      { path: "rest-endings" as const, body: { restId: generateRecordId() } },
    ])("IANA 名でないタイムゾーンの $path を断ること", async ({ path, body }) => {
      mockCaptureExceptionOk();
      const response = await postGoalSetup(sessionToken, path, { ...body, timeZone: "東京" });
      expect({ status: response.status, body: await response.json() }).toEqual({
        status: 422,
        body: { code: "invalid_time_zone" },
      });
    });

    test.for(["ease-options", "rests", "rest-endings"] as const)(
      "セッションの無い %s を 401 で断ること",
      async (path) => {
        expect((await postGoalSetup(undefined, path, {})).status).toBe(401);
      },
    );
  });
});
