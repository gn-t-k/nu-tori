import { runInDurableObject } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { computeStartOfWeek } from "../../domain/compute-start-of-week";
import { millisecondsPerDay } from "../../domain/milliseconds-per-day";
import { generateRecordId, type RecordId } from "../../domain/record-id";
import { durableObjectTables } from "../../durable-object/durable-object-tables";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { durableObjectFactory } from "../../durable-object/testing/durable-object-factory";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { recordDailyWeights } from "../../http/goal-setup-routes/testing/record-daily-weights";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { type PushResults, pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { markTestUser } from "../../subscription-status/http/testing/mark-test-user";
import { placeFreeTrialLastDay } from "../../subscription-status/http/testing/place-free-trial-last-day";
import { recordMealEnergies } from "../../weekly-review/http/testing/record-meal-energies";
import { daysFrom } from "../../weekly-review/testing/days-from";
import { answerMissingMealQuestionWrite } from "./testing/answer-missing-meal-question-write";

describe("記録の無い日が多い食事を聞く", () => {
  let accountId: string;
  let sessionToken: string;
  let monday: string;
  let goalId: RecordId;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId(), {
      timeZone: "Asia/Tokyo",
    }));
    useFakeClock(Date.now() + millisecondsPerDay);
    const goalStartedOn = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
    monday = addDays(computeStartOfWeek(goalStartedOn), 21);
    await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
      const goal = await factory.goals.create({ startedOn: goalStartedOn });
      goalId = goal.id;
      const estimate = await factory.expenditureEstimates.create({ effectiveOn: goalStartedOn });
      await factory.initialExpenditureEstimates.create({ expenditureEstimateId: estimate.id });
      await factory.dailyGuides.create({
        goalId: goal.id,
        expenditureEstimateId: estimate.id,
        effectiveOn: goalStartedOn,
      });
    });
  });

  const pull = async (appVersion = "2.0.0") =>
    (
      await (
        await pullSyncChanges(sessionToken, { clientState: { appVersion } })
      ).json<PullResult>()
    ).changes;

  const recordsOf = async (kind: string) =>
    (await pull()).filter((change) => change.kind === kind).map(({ record }) => record);

  const pullOn = async (day: string, appVersion?: string) => {
    vi.setSystemTime(Date.parse(`${day}T00:00:00Z`));
    await pull(appVersion);
    return recordsOf("missing_meal_question");
  };

  const recordBreakfastAndDinner = async (days: readonly string[]) => {
    await recordMealEnergies(accountId, days, 700, "07:30");
    await recordMealEnergies(accountId, days, 1100, "19:00");
  };

  const useLatestVersionBefore = async (day: string) => {
    vi.setSystemTime(Date.parse(`${addDays(day, -1)}T00:00:00Z`));
    await pull();
  };

  const answer = async (questionId: unknown, chosen?: string) => {
    vi.setSystemTime(Date.now() + 1000);
    const response = await pushSyncWrites(sessionToken, {
      writes: [answerMissingMealQuestionWrite(String(questionId), chosen)],
      clientState: { appVersion: "2.0.0" },
    });
    return (await response.json<PushResults>()).results.map(({ result }) => result);
  };

  describe("昼を記録しない人が、質問を出せる版のアプリで月曜に取りに行ったとき", () => {
    let question: Record<string, unknown>;
    beforeEach(async () => {
      await markTestUser(accountId);
      await recordBreakfastAndDinner(daysFrom(addDays(monday, -14), 14));
      await useLatestVersionBefore(monday);
      const [asked] = await pullOn(monday);
      if (asked === undefined) {
        throw new Error("前提: 質問が届く");
      }
      question = asked;
    });

    test("昼が無い日の数とともに、昼の質問が届くこと", () => {
      expect(question).toEqual({
        id: expect.any(String),
        slot: "lunch",
        askedOn: monday,
        missingDayCount: 14,
      });
    });

    test("次の月曜にも昼を記録していなくても、質問は1つのままなこと", async () => {
      await recordBreakfastAndDinner(daysFrom(monday, 7));
      expect(await pullOn(addDays(monday, 7))).toEqual([question]);
    });

    test("答えると質問に答えが付き、答え直すとあとの答えになり、省くと選んでいないに戻ること", async () => {
      expect(await answer(question["id"], "skipped")).toEqual(["applied"]);
      expect(await recordsOf("missing_meal_question")).toEqual([
        { ...question, answer: "skipped" },
      ]);
      expect(await answer(question["id"], "forgotten")).toEqual(["applied"]);
      expect(await recordsOf("missing_meal_question")).toEqual([
        { ...question, answer: "forgotten" },
      ]);
      expect(await answer(question["id"])).toEqual(["applied"]);
      expect(await recordsOf("missing_meal_question")).toEqual([question]);
    });

    test("知らない質問への答えを、受け付けないこと", async () => {
      expect(await answer(generateRecordId(), "skipped")).toEqual(["rejected"]);
    });

    test("食べないことが多いと答えた昼を、いつもの食事の時刻から外すこと", async () => {
      await recordMealEnergies(accountId, daysFrom(addDays(monday, -14), 14), 500, "12:00");
      await answer(question["id"], "forgotten");
      expect(await recordsOf("usual_meal_times")).toMatchObject([
        { times: [{ slot: "breakfast" }, { slot: "lunch" }, { slot: "dinner" }] },
      ]);
      await answer(question["id"], "skipped");
      expect(await recordsOf("usual_meal_times")).toMatchObject([
        { times: [{ slot: "breakfast" }, { slot: "dinner" }] },
      ]);
    });

    const reviewNextWeekAfter = async (chosen: string | undefined) => {
      if (chosen !== undefined) {
        await answer(question["id"], chosen);
      }
      await recordBreakfastAndDinner(daysFrom(monday, 7));
      vi.setSystemTime(Date.parse(`${addDays(monday, 7)}T00:00:00Z`));
      await recordDailyWeights(sessionToken, daysFrom(addDays(monday, -14), 21), 70);
      await pull();
      return (await recordsOf("weekly_review")).find(
        ({ effectiveOn }) => effectiveOn === addDays(monday, 7),
      );
    };

    test("答えなければ、昼の無い週を次の月曜に見直すこと", async () => {
      expect(await reviewNextWeekAfter(undefined)).toMatchObject({ review: expect.anything() });
    });

    test("食べないことが多いと答えると、昼の無い週を次の月曜に見直すこと", async () => {
      expect(await reviewNextWeekAfter("skipped")).toMatchObject({ review: expect.anything() });
    });

    test("書き忘れが多いと答えると、昼の無い週を食事の記録が少ないとして見送ること", async () => {
      expect(await reviewNextWeekAfter("forgotten")).toMatchObject({
        deferral: { reason: "few_meal_records" },
      });
    });
  });

  test("昼の量を推定できなかった日も、昼を記録した日に数えること", async () => {
    await markTestUser(accountId);
    const days = daysFrom(addDays(monday, -14), 14);
    await recordBreakfastAndDinner(days);
    await recordMealEnergies(accountId, days.slice(0, 5), undefined, "12:00");
    await useLatestVersionBefore(monday);
    expect(await pullOn(monday)).toMatchObject([{ slot: "lunch", missingDayCount: 9 }]);
  });

  test("質問を出せない版のアプリの人には聞かず、上げたあとの月曜に聞くこと", async () => {
    await markTestUser(accountId);
    await recordBreakfastAndDinner(daysFrom(addDays(monday, -14), 21));
    vi.setSystemTime(Date.parse(`${addDays(monday, -1)}T00:00:00Z`));
    await pull("1.3.2");
    expect(await pullOn(monday, "1.3.2")).toEqual([]);
    expect(await pullOn(addDays(monday, 7))).toMatchObject([
      { slot: "lunch", askedOn: addDays(monday, 7) },
    ]);
  });

  test("何週もまとめて見直すときは、いちばん新しい週だけで聞くこと", async () => {
    await markTestUser(accountId);
    await recordBreakfastAndDinner(daysFrom(addDays(monday, -14), 28));
    await useLatestVersionBefore(addDays(monday, -14));
    expect(await pullOn(addDays(monday, 14))).toMatchObject([{ askedOn: addDays(monday, 14) }]);
  });

  test("サブスクリプションが切れて見送る週には聞かないこと", async () => {
    await placeFreeTrialLastDay(accountId, addDays(monday, -1));
    await recordBreakfastAndDinner(daysFrom(addDays(monday, -14), 14));
    await useLatestVersionBefore(monday);
    expect(await pullOn(monday)).toEqual([]);
  });

  test("目標の休みで見送る週には聞かないこと", async () => {
    await markTestUser(accountId);
    await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
      const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
      await factory.weightChangeGoals.create({ goalId, deadlineOn: addDays(monday, 90) });
      await factory.goalRests.create({ goalId, startedOn: addDays(monday, -14), days: 7 });
    });
    await recordBreakfastAndDinner(daysFrom(addDays(monday, -14), 14));
    await useLatestVersionBefore(monday);
    expect(await pullOn(monday)).toEqual([]);
  });
});
