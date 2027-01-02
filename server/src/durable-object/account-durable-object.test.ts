import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { type DurableObject, env } from "cloudflare:workers";
import { beforeEach, describe, expect, test } from "vitest";
import { mockAccountRequestsOk } from "../account/domain/account-requests.mock";
import { generateRecordId, type RecordId } from "../domain/record-id";
import { useFakeClock } from "../estimation/http/testing/use-fake-clock";
import type { SyncClientState } from "../domain/sync-client-state";
import { enableUsageEventSending } from "../http/sync-routes/testing/enable-usage-event-sending";
import { mockSetUserOk } from "../observability/set-user.mock";
import {
  mockPostHogCaptureEndpointOk,
  mockPostHogCaptureEndpointPendingOk,
  readPostHogCapturedEvents,
} from "../observability/testing";
import { durableObjectTables } from "./durable-object-tables";
import type { AccountDurableObject } from "./account-durable-object";
import { getAccountDurableObject } from "./get-account-durable-object";
import { durableObjectFactory } from "./testing/durable-object-factory";

describe("アカウントの Durable Object", () => {
  describe("アカウント ID の名前で得た Durable Object が要求を受けたとき", () => {
    let accountId: string;
    let setUserSpy: ReturnType<typeof mockSetUserOk>;
    beforeEach(() => {
      accountId = generateRecordId();
      setUserSpy = mockSetUserOk();
      mockAccountRequestsOk();
    });

    for (const { name, call } of Object.values(allRequestCalls)) {
      test(`${name}で、名前のアカウント ID を Sentry の user の ID に付けること`, async () => {
        await call(accountId);
        expect(setUserSpy).toHaveBeenCalledWith({ id: accountId });
      });
    }
  });

  describe("アカウント ID の名前で得た Durable Object が写真を受け取ったとき", () => {
    let accountId: string;
    let photoId: RecordId;
    beforeEach(() => {
      accountId = generateRecordId();
      photoId = generateRecordId();
    });

    test("名前のアカウント ID の置き場に置くこと", async () => {
      await getAccountDurableObject(env, accountId).receiveMealPhoto({
        photoId,
        photo: new ArrayBuffer(1),
      });
      expect(await env.PHOTOS.head(`${accountId}/meal-photos/${photoId}`)).not.toBeNull();
    });
  });

  describe("名前の無い Durable Object が要求を受けたとき", () => {
    let stub: DurableObjectStub<AccountDurableObject>;
    beforeEach(() => {
      mockAccountRequestsOk();
      stub = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
    });

    for (const { name, call } of Object.values(allRequestCalls)) {
      test(`${name}を例外にすること`, async () => {
        await expect(
          runInDurableObject(stub, async (instance) => {
            await call(instance);
          }),
        ).rejects.toThrow("アカウント ID が読めない");
      });
    }
  });

  describe("東京で 2030-01-01 に最初のサインインを書いたとき", () => {
    let accountId: string;
    beforeEach(async () => {
      accountId = generateRecordId();
      useFakeClock(Date.parse("2030-01-01T03:00:00Z"));
      await callRecordFirstSignIn(accountId);
    });

    test("課金の確かめの時刻（無料体験の終わり）にアラームを張ること", async () => {
      expect(await readAlarm(accountId)).toBe(Date.parse("2030-01-30T15:00:00Z"));
    });
  });

  describe("要求を受けたとき", () => {
    let accountId: string;
    beforeEach(() => {
      accountId = generateRecordId();
      useFakeClock(Date.parse("2030-01-01T03:00:00Z"));
      mockAccountRequestsOk();
    });

    describe("動かす仕事の無いアカウントに、古いアラームが張られているとき", () => {
      beforeEach(async () => {
        await armStaleAlarm(accountId);
      });

      for (const { name, call } of Object.values(requestCalls)) {
        test(`${name}のあと、アラームを外すこと`, async () => {
          await call(accountId);
          expect(await readAlarm(accountId)).toBeNull();
        });
      }
    });

    describe("2030-01-01 に東京で最初のサインインを書き、そのあと古いアラームが張られているとき", () => {
      beforeEach(async () => {
        await callRecordFirstSignIn(accountId);
        await armStaleAlarm(accountId);
      });

      for (const { name, call } of Object.values(requestCalls)) {
        test(`${name}のあと、課金の確かめの時刻に張り直すこと`, async () => {
          await call(accountId);
          expect(await readAlarm(accountId)).toBe(Date.parse("2030-01-30T15:00:00Z"));
        });
      }
    });
  });

  describe("アカウント ID の名前で得た Durable Object のアラームが動いたとき", () => {
    let accountId: string;
    let setUserSpy: ReturnType<typeof mockSetUserOk>;
    beforeEach(async () => {
      accountId = generateRecordId();
      const stub = getAccountDurableObject(env, accountId);
      await runInDurableObject(stub, (_, state) => state.storage.setAlarm(Date.now() + 3_600_000));
      setUserSpy = mockSetUserOk();
      await runDurableObjectAlarm(stub);
    });

    test("名前のアカウント ID を、Sentry の user の ID に付けること", () => {
      expect(setUserSpy).toHaveBeenCalledWith({ id: accountId });
    });
  });

  describe("名前の無い Durable Object のアラームが動いたとき", () => {
    let stub: DurableObjectStub;
    beforeEach(async () => {
      stub = env.ACCOUNT.get(env.ACCOUNT.newUniqueId());
      await runInDurableObject(stub, (_, state) => state.storage.setAlarm(Date.now() + 3_600_000));
    });

    test("例外にすること", async () => {
      await expect(runDurableObjectAlarm(stub)).rejects.toThrow("アカウント ID が読めない");
    });
  });

  describe("出来事を返す入口を、本番のサーバーで呼んだとき", () => {
    let accountId: string;
    let fetchSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(() => {
      accountId = generateRecordId();
    });

    describe("利用状況を送らない設定のとき", () => {
      beforeEach(async () => {
        await saveSendsUsageData(accountId, false);
        await enableUsageEventSending(accountId);
        fetchSpy = mockPostHogCaptureEndpointOk();
        mockAccountRequestsOk();
      });

      describe("送る要求", () => {
        beforeEach(async () => {
          await callPushSyncWrites(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("取りに行く要求", () => {
        beforeEach(async () => {
          await callPullSyncChanges(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("写真を受け取る要求", () => {
        beforeEach(async () => {
          await callReceiveMealPhoto(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("目標の下見の要求", () => {
        beforeEach(async () => {
          await callPreviewGoalSetup(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("目標案の要求", () => {
        beforeEach(async () => {
          await callProposeGoals(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("自分で決める目標体重の要求", () => {
        beforeEach(async () => {
          await callAssessCustomTargetWeight(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("目標を決める要求", () => {
        beforeEach(async () => {
          await callDecideGoal(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });

      describe("アラーム", () => {
        beforeEach(async () => {
          await runAlarm(accountId);
        });

        test("PostHog に送らないこと", () => {
          expect(readPostHogCapturedEvents(fetchSpy)).toEqual([]);
        });
      });
    });

    describe("利用状況を送る設定のとき", () => {
      beforeEach(async () => {
        await saveSendsUsageData(accountId, true);
        await enableUsageEventSending(accountId);
        fetchSpy = mockPostHogCaptureEndpointOk();
        mockAccountRequestsOk();
      });

      describe("送る要求", () => {
        beforeEach(async () => {
          await callPushSyncWrites(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("PostHog が答えを返す前に、記録を消す呼び出しをしたとき", () => {
        let order: string[];
        beforeEach(async () => {
          const posthogResponse = Promise.withResolvers<Response>();
          mockPostHogCaptureEndpointPendingOk(posthogResponse.promise);
          await callPushSyncWrites(accountId);
          order = [];
          const deleting = getAccountDurableObject(env, accountId)
            .deleteRecords()
            .then(() => order.push("deleteRecords が返った"));
          await new Promise((resolve) => setTimeout(resolve, 50));
          order.push("PostHog が答えた");
          posthogResponse.resolve(Response.json({ status: 1 }));
          await deleting;
        });

        test("送りかけの出来事を送り終えてから返ること", () => {
          expect(order).toEqual(["PostHog が答えた", "deleteRecords が返った"]);
        });
      });

      describe("取りに行く要求", () => {
        beforeEach(async () => {
          await callPullSyncChanges(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("写真を受け取る要求", () => {
        beforeEach(async () => {
          await callReceiveMealPhoto(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("目標の下見の要求", () => {
        beforeEach(async () => {
          await callPreviewGoalSetup(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("目標案の要求", () => {
        beforeEach(async () => {
          await callProposeGoals(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("自分で決める目標体重の要求", () => {
        beforeEach(async () => {
          await callAssessCustomTargetWeight(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("目標を決める要求", () => {
        beforeEach(async () => {
          await callDecideGoal(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });

      describe("アラーム", () => {
        beforeEach(async () => {
          await runAlarm(accountId);
        });

        test("口が返した出来事を PostHog に送ること", () => {
          expect(readPostHogCapturedEvents(fetchSpy).map(({ event }) => event)).toEqual([
            "meal_photo_receipt_failed",
          ]);
        });
      });
    });
  });
});

const saveSendsUsageData = (accountId: string, sendsUsageData: boolean) =>
  runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
    await durableObjectFactory(
      drizzle(state.storage, { schema: durableObjectTables }),
    ).accountSettings.create({ sendsUsageData });
  });

const clientState: SyncClientState = {
  deviceId: "device-1",
  timeZone: "Asia/Tokyo",
  appVersion: "1.0.0",
  osVersion: "26.0",
  pendingWriteCount: 0,
  oldestPendingWriteAgeSeconds: undefined,
  pendingPhotoCount: 0,
};

const goalSetupSituation = {
  timeZone: "Asia/Tokyo",
  preUseEnergyIntakes: [],
  bodyData: undefined,
};

type RequestName = Exclude<keyof AccountDurableObject, keyof DurableObject>;

type AccountIdOrInstance = string | Pick<AccountDurableObject, RequestName>;

const stubOf = (target: AccountIdOrInstance) =>
  typeof target === "string" ? getAccountDurableObject(env, target) : target;

const callDeleteRecords = (target: AccountIdOrInstance) => stubOf(target).deleteRecords();

const callRecordFirstSignIn = (target: AccountIdOrInstance) =>
  stubOf(target).recordFirstSignIn({
    signedInAt: new Date(),
    timeZone: "Asia/Tokyo",
    isFreeTrialUsedByEarlierAccount: false,
    agreedTermsVersion: undefined,
  });

const readAlarm = (accountId: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
    state.storage.getAlarm(),
  );

const armStaleAlarm = (accountId: string) =>
  runInDurableObject(getAccountDurableObject(env, accountId), (_, state) =>
    state.storage.setAlarm(Date.parse("2030-01-02T00:00:00Z")),
  );

const callPushSyncWrites = (target: AccountIdOrInstance) =>
  stubOf(target).pushSyncWrites({
    source: { type: "device", clientState },
    writes: [],
    isFinalBatch: true,
  });

const callRecordReadMeal = (target: AccountIdOrInstance) =>
  stubOf(target).recordReadMeal(
    { clientId: "client-1", requestId: "request-1", eatenAt: undefined, dishes: [] },
    new Date(),
  );

const callRecordPluginWeight = (target: AccountIdOrInstance) =>
  stubOf(target).recordPluginWeight(
    { clientId: "client-1", requestId: "request-1", weightKilograms: 60, measuredAt: undefined },
    new Date(),
  );

const callCorrectPluginWeight = (target: AccountIdOrInstance) =>
  stubOf(target).correctPluginWeight(
    {
      clientId: "client-1",
      requestId: "request-1",
      weightKilograms: 60,
      measuredAt: undefined,
      correctsWeightId: generateRecordId(),
    },
    new Date(),
  );

const callDeleteReadMeal = (target: AccountIdOrInstance) =>
  stubOf(target).deleteReadMeal({ clientId: "client-1", mealId: generateRecordId() }, new Date());

const callProposePluginGoals = (target: AccountIdOrInstance) =>
  stubOf(target).proposePluginGoals(
    { plan: { direction: "maintain" }, bodyData: undefined },
    new Date(),
  );

const callDecidePluginGoal = (target: AccountIdOrInstance) =>
  stubOf(target).decidePluginGoal(
    {
      clientId: "client-1",
      requestId: "request-1",
      startedOn: "2026-10-21",
      choice: { type: "maintain" },
      shown: {
        targetWeightKg: 60,
        dailyGuide: { energyKcal: 2000, proteinG: 100, fatG: 60, carbohydrateG: 250 },
      },
      bodyData: undefined,
    },
    new Date(),
  );

const callReadToday = (target: AccountIdOrInstance) => stubOf(target).readToday(new Date());

const callPullSyncChanges = (target: AccountIdOrInstance) =>
  stubOf(target).pullSyncChanges({
    clientState,
    afterSequence: 0,
  });

const callPullSyncHistory = (target: AccountIdOrInstance) =>
  stubOf(target).pullSyncHistory({
    kinds: ["meal"],
    beforeSequence: undefined,
    timeZone: clientState.timeZone,
  });

const callReceiveMealPhoto = (target: AccountIdOrInstance) =>
  stubOf(target).receiveMealPhoto({
    photoId: generateRecordId(),
    photo: new ArrayBuffer(0),
  });

const callPreviewGoalSetup = (target: AccountIdOrInstance) =>
  stubOf(target).previewGoalSetup({ ...goalSetupSituation, direction: "maintain" }, new Date());

const callProposeGoals = (target: AccountIdOrInstance) =>
  stubOf(target).proposeGoals(
    { ...goalSetupSituation, plan: { direction: "maintain" } },
    new Date(),
  );

const callAssessCustomTargetWeight = (target: AccountIdOrInstance) =>
  stubOf(target).assessCustomTargetWeight(
    { ...goalSetupSituation, direction: "lose", deadlineOn: "2026-12-31", targetWeightKg: 60 },
    new Date(),
  );

const callDecideGoal = (target: AccountIdOrInstance) =>
  stubOf(target).decideGoal(
    {
      ...goalSetupSituation,
      requestId: generateRecordId(),
      startedOn: "2026-10-21",
      choice: { type: "maintain" },
      shown: {
        targetWeightKg: 60,
        dailyGuide: { energyKcal: 2000, proteinG: 100, fatG: 60, carbohydrateG: 250 },
      },
      rejectedCustomTargetWeightCount: 0,
    },
    new Date(),
  );

const callOfferGoalEase = (target: AccountIdOrInstance) =>
  stubOf(target).offerGoalEase({ timeZone: goalSetupSituation.timeZone }, new Date());

const callStartGoalRest = (target: AccountIdOrInstance) =>
  stubOf(target).startGoalRest(
    {
      timeZone: goalSetupSituation.timeZone,
      requestId: generateRecordId(),
      startedOn: "2026-10-21",
      days: 7,
      shown: {
        deadlineOn: "2027-01-07",
        dailyGuide: { energyKcal: 2000, proteinG: 100, fatG: 60, carbohydrateG: 250 },
      },
    },
    new Date(),
  );

const callEndGoalRest = (target: AccountIdOrInstance) =>
  stubOf(target).endGoalRest(
    { timeZone: goalSetupSituation.timeZone, restId: generateRecordId() },
    new Date(),
  );

const runAlarm = async (accountId: string) => {
  const stub = getAccountDurableObject(env, accountId);
  await runInDurableObject(stub, (_, state) => state.storage.setAlarm(Date.now() + 3_600_000));
  await runDurableObjectAlarm(stub);
};

const callReadMealPhoto = (target: AccountIdOrInstance) =>
  stubOf(target).readMealPhoto(generateRecordId());

const callFindLastEstimationAttemptConclusionOfMeal = (target: AccountIdOrInstance) =>
  stubOf(target).findLastEstimationAttemptConclusionOfMeal(generateRecordId());

const callWatchReply = (target: AccountIdOrInstance) =>
  stubOf(target).watchReply(generateRecordId());

const callFindTermsAgreementRequirement = (target: AccountIdOrInstance) =>
  stubOf(target).findTermsAgreementRequirement();

const callAgreeToTerms = (target: AccountIdOrInstance) =>
  stubOf(target).agreeToTerms({
    requestId: generateRecordId(),
    termsVersion: "unknown",
  });

const transaction = {
  environment: "sandbox",
  appStoreOriginalTransactionId: "1",
  appStoreTransactionId: "1",
  appStoreProductId: "app.nu-tori.subscription.monthly",
  transactionReason: "purchase",
  purchasedAt: new Date("2030-01-01T03:00:00Z"),
  expiresAt: new Date("2030-02-01T03:00:00Z"),
  appAccountToken: undefined,
  revokedAt: undefined,
} as const;

const callReportSubscriptionTransaction = (target: AccountIdOrInstance) =>
  stubOf(target).reportSubscriptionTransaction({
    requestId: generateRecordId(),
    trigger: "purchase",
    transaction,
  });

const callReceiveAppStoreServerNotification = (target: AccountIdOrInstance) =>
  stubOf(target).receiveAppStoreServerNotification({
    notificationUuid: generateRecordId(),
    notificationType: "DID_RENEW",
    notificationSubtype: undefined,
    signedAt: new Date("2030-01-01T03:00:00Z"),
    transaction,
    gracePeriodExpiresAt: undefined,
  });

const requestCalls = {
  pushSyncWrites: { name: "送る要求", call: callPushSyncWrites },
  recordReadMeal: { name: "読み取り済みの食事を記録する要求", call: callRecordReadMeal },
  recordPluginWeight: { name: "プラグインの体重の要求", call: callRecordPluginWeight },
  correctPluginWeight: { name: "プラグインの体重を直す要求", call: callCorrectPluginWeight },
  deleteReadMeal: { name: "読み取り済みの食事を消す要求", call: callDeleteReadMeal },
  proposePluginGoals: { name: "プラグインの目標案の要求", call: callProposePluginGoals },
  decidePluginGoal: { name: "プラグインの目標を決める要求", call: callDecidePluginGoal },
  readToday: { name: "今日の状況を読む要求", call: callReadToday },
  pullSyncChanges: { name: "取りに行く要求", call: callPullSyncChanges },
  pullSyncHistory: { name: "新しい順に取りに行く要求", call: callPullSyncHistory },
  receiveMealPhoto: { name: "写真を受け取る要求", call: callReceiveMealPhoto },
  readMealPhoto: { name: "写真を読む要求", call: callReadMealPhoto },
  findLastEstimationAttemptConclusionOfMeal: {
    name: "最後の推定の試みの結論を読む要求",
    call: callFindLastEstimationAttemptConclusionOfMeal,
  },
  watchReply: { name: "見守る要求", call: callWatchReply },
  previewGoalSetup: { name: "目標の下見の要求", call: callPreviewGoalSetup },
  proposeGoals: { name: "目標案の要求", call: callProposeGoals },
  assessCustomTargetWeight: {
    name: "自分で決める目標体重の要求",
    call: callAssessCustomTargetWeight,
  },
  decideGoal: { name: "目標を決める要求", call: callDecideGoal },
  offerGoalEase: { name: "きついときに選べるものの要求", call: callOfferGoalEase },
  startGoalRest: { name: "目標を休む要求", call: callStartGoalRest },
  endGoalRest: { name: "休みを終える要求", call: callEndGoalRest },
  findTermsAgreementRequirement: {
    name: "規約への同意が要るかを読む要求",
    call: callFindTermsAgreementRequirement,
  },
  agreeToTerms: { name: "規約に同意する要求", call: callAgreeToTerms },
  reportSubscriptionTransaction: { name: "取引の知らせ", call: callReportSubscriptionTransaction },
  receiveAppStoreServerNotification: {
    name: "App Store のサーバー通知",
    call: callReceiveAppStoreServerNotification,
  },
} satisfies Record<
  Exclude<RequestName, "recordFirstSignIn" | "deleteRecords">,
  { name: string; call: (target: AccountIdOrInstance) => Promise<unknown> }
>;

const allRequestCalls = {
  ...requestCalls,
  recordFirstSignIn: { name: "最初のサインインを書く要求", call: callRecordFirstSignIn },
  deleteRecords: { name: "記録を消す要求", call: callDeleteRecords },
} satisfies Record<
  RequestName,
  { name: string; call: (target: AccountIdOrInstance) => Promise<unknown> }
>;
