import { env, runInDurableObject } from "cloudflare:test";
import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../auth/testing";
import { addDays } from "../domain/add-days";
import { computeCalendarDayInTimeZone } from "../domain/compute-calendar-day-in-time-zone";
import { computeStartOfWeek } from "../domain/compute-start-of-week";
import { generateRecordId } from "../domain/record-id";
import { useFakeClock } from "../estimation/http/testing/use-fake-clock";
import { pullSyncChanges, type PullResult } from "../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../http/testing";
import type { AccountDurableObject } from "./account-durable-object";
import { getAccountDurableObject } from "./get-account-durable-object";

type ProposalsRequest = Parameters<AccountDurableObject["proposePluginGoals"]>[0];
type Proposed = Awaited<ReturnType<AccountDurableObject["proposePluginGoals"]>>["result"];
type DecisionRequest = Parameters<AccountDurableObject["decidePluginGoal"]>[0];
type Decided = Awaited<ReturnType<AccountDurableObject["decidePluginGoal"]>>["result"];

const millisecondsPerDay = 86_400_000;

const bodyData = {
  sex: "female",
  heightCentimeters: 160,
  ageYears: 35,
  activity: { type: "level", level: "standing" },
} as const;

const succeeded = <T, E>(result: R.Result<T, E>): T => {
  if (R.isFailure(result)) {
    throw new Error("プラグインの要求が断られた", { cause: result.error });
  }
  return result.value;
};

const failureOf = <T, E>(result: R.Result<T, E>): E | undefined =>
  R.isFailure(result) ? result.error : undefined;

describe("プラグインから決める目標", () => {
  let accountId: string;
  let sessionToken: string;
  let clock: ReturnType<typeof useFakeClock>;
  let today: string;
  let deadlineOn: string;
  let recordWeight: (weightKilograms: number) => Promise<void>;
  let propose: (overrides?: Partial<ProposalsRequest>) => Promise<Proposed>;
  let decide: (request: DecisionRequest) => Promise<Decided>;
  let composeStandard: (
    pace?: "gentle" | "standard" | "hard",
    overrides?: Partial<DecisionRequest>,
  ) => Promise<DecisionRequest>;
  let countRows: (table: string) => Promise<number>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    // 週の見直しは月曜に当たるので、始まりを火曜にそろえる
    const tomorrow = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 1);
    today = addDays(computeStartOfWeek(tomorrow), 8);
    clock = useFakeClock(Date.parse(`${today}T12:00:00+09:00`));
    deadlineOn = addDays(today, 83);
    const stub = getAccountDurableObject(env, accountId);
    recordWeight = async (weightKilograms) => {
      succeeded(
        (
          await stub.recordPluginWeight(
            { clientId: "client-1", requestId: "weight", weightKilograms, measuredAt: undefined },
            new Date(),
          )
        ).result,
      );
    };
    propose = async (overrides = {}) =>
      (
        await stub.proposePluginGoals(
          {
            plan: { direction: "lose", deadlineOn, customTargetWeightKg: undefined },
            bodyData,
            ...overrides,
          },
          new Date(),
        )
      ).result;
    decide = async (request) => (await stub.decidePluginGoal(request, new Date())).result;
    composeStandard = async (pace = "standard", overrides = {}) => {
      const { proposals } = succeeded(await propose());
      const proposal =
        proposals.plan.direction === "maintain"
          ? undefined
          : proposals.plan.proposals.find((candidate) => candidate.pace === pace);
      if (proposal?.status !== "offered") {
        throw new Error("出せる案が無い");
      }
      return {
        clientId: "client-1",
        requestId: "goal-1",
        startedOn: proposals.startedOn,
        choice: { type: "proposal", direction: "lose", deadlineOn, pace },
        shown: { targetWeightKg: proposal.targetWeightKg, dailyGuide: proposal.dailyGuide },
        bodyData,
        ...overrides,
      };
    };
    countRows = (table) =>
      runInDurableObject(
        stub,
        (_, state) =>
          state.storage.sql.exec<{ count: number }>(`SELECT count(*) AS count FROM ${table}`).one()
            .count,
      );
  });

  describe("体重の記録が無い人が、目標案を求めたとき", () => {
    test("体重の記録が無いと断ること", async () => {
      expect(failureOf(await propose())).toMatchObject({ reason: "weight_record_missing" });
    });
  });

  describe("体重を記録した人が、初めての目標を決めるとき", () => {
    beforeEach(async () => {
      await recordWeight(72.4);
    });

    test("体の情報が無いと、目標案を出さずに断ること", async () => {
      expect(failureOf(await propose({ bodyData: undefined }))).toMatchObject({
        reason: "body_data_missing",
      });
    });

    test("期限が範囲の外だと断ること", async () => {
      deadlineOn = addDays(today, 7);
      expect(failureOf(await propose())).toMatchObject({
        reason: "deadline_out_of_range",
      });
    });

    test("自分で決めた目標体重を渡すと、3つの案と、その目標体重の目安を返すこと", async () => {
      expect(
        succeeded(
          await propose({ plan: { direction: "lose", deadlineOn, customTargetWeightKg: 70 } }),
        ),
      ).toMatchObject({
        proposals: {
          startedOn: today,
          plan: { proposals: [{ pace: "gentle" }, { pace: "standard" }, { pace: "hard" }] },
        },
        customTargetWeight: { status: "accepted", targetWeightKg: 70 },
      });
    });

    test("目標案を求めただけでは、目標を書かないこと", async () => {
      await propose();
      expect(await countRows("goals")).toBe(0);
    });

    describe("標準の案に決めたとき", () => {
      let request: DecisionRequest;
      let decided: Decided;
      beforeEach(async () => {
        request = await composeStandard();
        decided = await decide(request);
      });

      test("決めたことと、今日の目安と今の目標を返すこと", () => {
        const { energyKcal, proteinG, fatG, carbohydrateG } = request.shown.dailyGuide;
        expect(succeeded(decided)).toMatchObject({
          decision: { status: "decided" },
          today: {
            guide: { energyKcal, protein: proteinG, fat: fatG, carbohydrate: carbohydrateG },
            goal: {
              direction: "lose",
              targetWeightKg: request.shown.targetWeightKg,
              startedOn: today,
              deadlineOn,
            },
          },
        });
      });

      test("アプリに、目標と1日の目安と推定消費カロリーが届くこと", async () => {
        const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
        expect(changes.map(({ kind }) => kind)).toEqual(
          expect.arrayContaining(["goal", "daily_guide", "expenditure_estimate"]),
        );
      });

      test("同じ要求をやり直すと、増やさずに、決めたと返すこと", async () => {
        clock.advance(60_000);
        expect(succeeded(await decide(request)).decision.status).toBe("decided");
        expect(await countRows("goals")).toBe(1);
      });

      describe("体の情報を渡さずに、ゆるめの案に立て直したとき", () => {
        beforeEach(async () => {
          const next = await composeStandard("gentle", { bodyData: undefined });
          succeeded(await decide(next));
        });

        test("前の目標を閉じて、新しい目標にすること", async () => {
          expect([await countRows("goals"), await countRows("goal_closures")]).toEqual([2, 1]);
        });

        test("前の要求をやり直すと、もう替わっていると断ること", async () => {
          expect(failureOf(await decide(request))?.name).toBe("PluginGoalAlreadyReplacedError");
          expect(await countRows("goals")).toBe(2);
        });
      });
    });

    describe("見せた次の日に決めたとき", () => {
      let decided: Decided;
      beforeEach(async () => {
        const request = await composeStandard();
        clock.advance(millisecondsPerDay);
        decided = await decide(request);
      });

      test("決めずに、その日から始める新しい案を返すこと", async () => {
        expect(succeeded(decided).decision).toMatchObject({
          status: "recalculated",
          proposals: { startedOn: addDays(today, 1) },
        });
        expect(await countRows("goals")).toBe(0);
      });
    });

    describe("受け付けない目標体重に決めようとしたとき", () => {
      let decided: Decided;
      beforeEach(async () => {
        const request = await composeStandard();
        decided = await decide({
          ...request,
          choice: { type: "custom", direction: "lose", deadlineOn, targetWeightKg: 40 },
          shown: { ...request.shown, targetWeightKg: 40 },
        });
      });

      test("決めずに、受け付けるいちばん近い目標体重を返すこと", async () => {
        expect(succeeded(decided).decision).toMatchObject({
          status: "custom_target_weight_rejected",
          nearestAcceptedTargetWeightKg: expect.any(Number),
        });
        expect(await countRows("goals")).toBe(0);
      });
    });
  });

  describe("目標のあるアプリの人に、まだ見直していない週があるとき", () => {
    beforeEach(async () => {
      await recordWeight(72.4);
      succeeded(await decide(await composeStandard()));
      await pushSyncWrites(sessionToken, { writes: [], isFinalBatch: true });
      clock.advance(7 * millisecondsPerDay);
      deadlineOn = addDays(today, 90);
    });

    test("目標案を求めただけでは、週を見直さないこと", async () => {
      succeeded(await propose());
      expect(await countRows("weekly_reviews")).toBe(0);
    });

    describe("立て直したとき", () => {
      beforeEach(async () => {
        succeeded(await decide(await composeStandard("gentle")));
      });

      test("前の目標で週を見直してから、新しい目標に替えること", async () => {
        expect([await countRows("weekly_reviews"), await countRows("goals")]).toEqual([1, 2]);
      });

      test("そのあとの端末の要求が通ること", async () => {
        expect((await pullSyncChanges(sessionToken)).status).toBe(200);
      });
    });
  });
});
