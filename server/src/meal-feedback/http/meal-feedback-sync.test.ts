import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { requireRecordId } from "../../http/sync-routes/testing/require-record-id";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { deleteMealWrite } from "../../meal/http/testing/delete-meal-write";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { resendSentTextAsConversationWrite } from "../../sent-text/http/testing/resend-sent-text-as-conversation-write";
import { insertMealFeedback } from "./testing/insert-meal-feedback";

describe("食後のフィードバックの同期", () => {
  let accountId: string;
  let sessionToken: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
  });

  const pullChanges = async () =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes;

  const pullFeedbackChanges = async () =>
    (await pullChanges())
      .filter(({ kind }) => kind.startsWith("meal_feedback"))
      .map(({ kind, recordId, record }) => ({ kind, recordId, record }));

  describe("フィードバックのある食事があるとき", () => {
    let mealId: string;
    beforeEach(async () => {
      mealId = generateRecordId();
      await pushSyncWrites(sessionToken, { writes: [createMealWrite({ meal: { id: mealId } })] });
      await insertMealFeedback(accountId, mealId, { body: "ひとこと", asksSetting: true });
    });

    test("食事の ID を記録の ID にして、本文と設定を聞くかが届くこと", async () => {
      expect(await pullFeedbackChanges()).toEqual([
        {
          kind: "meal_feedback",
          recordId: mealId,
          record: { mealId, body: "ひとこと", asksSetting: true },
        },
      ]);
    });

    describe("食事を消したとき", () => {
      beforeEach(async () => {
        await pushSyncWrites(sessionToken, { writes: [deleteMealWrite(mealId)] });
      });

      test("フィードバックの削除の印が届くこと", async () => {
        expect(await pullFeedbackChanges()).toEqual([
          { kind: "meal_feedback_deletion", recordId: mealId, record: {} },
        ]);
      });

      test("本文を消し、設定を聞いたことは残すこと", async () => {
        expect({
          feedbacks: await readRows(accountId, "SELECT meal_id FROM meal_feedbacks"),
          questions: await readRows(
            accountId,
            "SELECT meal_id FROM meal_feedback_setting_questions",
          ),
        }).toEqual({ feedbacks: [], questions: [{ meal_id: mealId }] });
      });
    });
  });

  describe("フィードバックの無い食事を消したとき", () => {
    beforeEach(async () => {
      const mealId = generateRecordId();
      await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { id: mealId } }), deleteMealWrite(mealId)],
      });
    });

    test("フィードバックの変更を足さないこと", async () => {
      expect(await pullFeedbackChanges()).toEqual([]);
    });
  });

  describe("フィードバックのある食事の元の文章を、会話として送り直したとき", () => {
    let mealId: string;
    beforeEach(async () => {
      useFakeClock(Date.now() + 86_400_000);
      mockCreateConversationProviderOk({ classification: "meal" });
      mockCreateEstimationProviderOk();
      const sentText = createSentTextWrite();
      await pushSyncWrites(sessionToken, { writes: [sentText] });
      await runEstimationAlarm(accountId);
      mealId = requireRecordId(await pullChanges(), ({ kind }) => kind === "meal");
      await insertMealFeedback(accountId, mealId, { body: "ひとこと" });
      await pushSyncWrites(sessionToken, {
        writes: [resendSentTextAsConversationWrite(String(sentText.sentText["id"]))],
      });
    });

    test("フィードバックの削除の印が届くこと", async () => {
      expect(await pullFeedbackChanges()).toEqual([
        { kind: "meal_feedback_deletion", recordId: mealId, record: {} },
      ]);
    });
  });
});
