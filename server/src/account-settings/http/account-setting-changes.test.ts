import { beforeEach, describe, expect, test } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { generateRecordId } from "../../domain/record-id";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { signInTestAccount } from "../../http/testing";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { mockCreateConversationProviderOk } from "../../reply/durable-object/create-conversation-provider/create-conversation-provider.mock";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { updateHealthConditionNoteSettingWrite } from "./testing/update-health-condition-note-setting-write";
import { updateMealFeedbackSettingWrite } from "./testing/update-meal-feedback-setting-write";
import { updateMealReminderSettingWrite } from "./testing/update-meal-reminder-setting-write";
import { updatePersonalNoteReadingSettingWrite } from "./testing/update-personal-note-reading-setting-write";
import { updateWeightReminderSettingWrite } from "./testing/update-weight-reminder-setting-write";

type Pushed = ReturnType<typeof switchBackAndForth>;

const switchBackAndForth = (createWrite: (value: boolean) => { id: string }) =>
  [createWrite(false), createWrite(false), createWrite(true)] as const;

describe("アカウントの設定の控え", () => {
  let accountId: string;
  let push: (...writes: unknown[]) => Promise<void>;
  let readChanges: (table: string, column: string) => Promise<unknown[]>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    let sessionToken: string;
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
    push = async (...writes) => {
      await pushSyncWrites(sessionToken, { writes });
    };
    readChanges = async (table, column) =>
      (
        await readRows(
          accountId,
          `SELECT sync_write_receipt_id, ${column} FROM ${table} ORDER BY rowid`,
        )
      ).map((row) => [row["sync_write_receipt_id"], row[column]]);
  });

  describe("5つの設定を、それぞれ切り替え、同じ値を送り、元に戻したとき", () => {
    let settingsId: string;
    let mealFeedback: Pushed;
    let personalNoteReading: Pushed;
    let healthConditionNote: Pushed;
    let mealReminder: Pushed;
    let weightReminder: Pushed;
    beforeEach(async () => {
      settingsId = generateRecordId();
      mealFeedback = switchBackAndForth((value) =>
        updateMealFeedbackSettingWrite(value, { accountSettingsId: settingsId }),
      );
      personalNoteReading = switchBackAndForth(updatePersonalNoteReadingSettingWrite);
      healthConditionNote = switchBackAndForth(updateHealthConditionNoteSettingWrite);
      mealReminder = switchBackAndForth(updateMealReminderSettingWrite);
      weightReminder = switchBackAndForth(updateWeightReminderSettingWrite);
      await push(
        ...mealFeedback,
        ...personalNoteReading,
        ...healthConditionNote,
        ...mealReminder,
        ...weightReminder,
      );
    });

    test("食後のフィードバックの設定は、値が変わった書き込みだけを控えること", async () => {
      expect(await readChanges("meal_feedback_setting_changes", "shows_meal_feedback")).toEqual([
        [mealFeedback[0].id, 0],
        [mealFeedback[2].id, 1],
      ]);
    });

    test("会話から覚えるかの設定は、値が変わった書き込みだけを控えること", async () => {
      expect(
        await readChanges("personal_note_reading_setting_changes", "remembers_from_conversation"),
      ).toEqual([
        [personalNoteReading[0].id, 0],
        [personalNoteReading[2].id, 1],
      ]);
    });

    test("病名なども覚えるかの設定は、値が変わった書き込みだけを控えること", async () => {
      expect(
        await readChanges("health_condition_note_setting_changes", "remembers_health_conditions"),
      ).toEqual([
        [healthConditionNote[0].id, 0],
        [healthConditionNote[2].id, 1],
      ]);
    });

    test("食事の記録忘れの通知の設定は、値が変わった書き込みだけを控えること", async () => {
      expect(await readChanges("meal_reminder_setting_changes", "reminds_meals")).toEqual([
        [mealReminder[0].id, 0],
        [mealReminder[2].id, 1],
      ]);
    });

    test("体重の記録忘れの通知の設定は、値が変わった書き込みだけを控えること", async () => {
      expect(await readChanges("weight_reminder_setting_changes", "reminds_weight")).toEqual([
        [weightReminder[0].id, 0],
        [weightReminder[2].id, 1],
      ]);
    });

    test("設定は、最初の書き込みが振った ID の1件のまま、あとの値を持つこと", async () => {
      expect(
        await readRows(
          accountId,
          `SELECT id, sends_usage_data, shows_meal_feedback, remembers_from_conversation, remembers_health_conditions, reminds_meals, reminds_weight
           FROM account_settings
           JOIN meal_feedback_settings ON meal_feedback_settings.account_settings_id = id
           JOIN personal_note_reading_settings ON personal_note_reading_settings.account_settings_id = id
           JOIN health_condition_note_settings ON health_condition_note_settings.account_settings_id = id
           JOIN meal_reminder_settings ON meal_reminder_settings.account_settings_id = id
           JOIN weight_reminder_settings ON weight_reminder_settings.account_settings_id = id`,
        ),
      ).toEqual([
        {
          id: settingsId,
          sends_usage_data: 1,
          shows_meal_feedback: 1,
          remembers_from_conversation: 1,
          remembers_health_conditions: 1,
          reminds_meals: 1,
          reminds_weight: 1,
        },
      ]);
    });
  });

  describe("病名などを覚えてよいかの問いを、設定が無いときに断ったとき", () => {
    let answerId: string;
    beforeEach(async () => {
      const clock = useFakeClock(Date.now() + 86_400_000);
      mockCreateConversationProviderOk({
        classification: "conversation",
        personalNoteChanges: ({ body }) => [{ type: "ask", body }],
      });
      clock.advance(60_000);
      const sentTextWrite = createSentTextWrite({ sentText: { body: "痛風がある" } });
      await push({ ...sentTextWrite, requestsPersonalNoteReading: true });
      await runEstimationAlarm(accountId);
      const [question] = await readRows(accountId, "SELECT id FROM personal_note_changes");
      answerId = generateRecordId();
      await push({
        id: answerId,
        type: "answer_personal_note_question",
        sentTextId: sentTextWrite.sentText["id"],
        changeId: question?.["id"],
        remembers: false,
      });
    });

    test("答えの書き込みを、病名なども覚えるかの設定の控えにすること", async () => {
      expect(
        await readChanges("health_condition_note_setting_changes", "remembers_health_conditions"),
      ).toEqual([[answerId, 0]]);
    });

    test("利用状況を送る既定で、設定を作ること", async () => {
      expect(await readRows(accountId, "SELECT sends_usage_data FROM account_settings")).toEqual([
        { sends_usage_data: 1 },
      ]);
    });
  });
});
