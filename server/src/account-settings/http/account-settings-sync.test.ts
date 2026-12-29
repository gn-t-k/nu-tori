import { generateRecordId } from "../../domain/record-id";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { signInTestAccount } from "../../http/testing";
import { pullSyncChanges, type PullResult } from "../../http/sync-routes/testing/pull-sync-changes";
import { withoutAccountWideChanges } from "../../http/sync-routes/testing/without-account-wide-changes";
import { pushSyncWrites, type PushResults } from "../../http/sync-routes/testing/push-sync-writes";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { updateAccountSettingsWrite } from "./testing/update-account-settings-write";
import { updateHealthConditionNoteSettingWrite } from "./testing/update-health-condition-note-setting-write";
import { updateMealFeedbackSettingWrite } from "./testing/update-meal-feedback-setting-write";
import { updateMealReminderSettingWrite } from "./testing/update-meal-reminder-setting-write";
import { updatePersonalNoteReadingSettingWrite } from "./testing/update-personal-note-reading-setting-write";
import { updateWeightReminderSettingWrite } from "./testing/update-weight-reminder-setting-write";
import { beforeEach, describe, expect, test } from "vitest";

const settingsId = generateRecordId();
const firstDevice = generateRecordId();
const secondDevice = generateRecordId();

describe("アカウントの設定の同期", () => {
  let accountId: string;
  let sessionToken: string;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    ({ accountId, sessionToken } = await signInTestAccount(generateRecordId()));
  });

  describe("記録が無いときに、利用状況を切り替える書き込みを送ったとき", () => {
    let write: ReturnType<typeof updateAccountSettingsWrite>;
    let response: Response;
    beforeEach(async () => {
      write = updateAccountSettingsWrite({
        accountSettings: { id: settingsId, sendsUsageData: false },
      });
      response = await pushSyncWrites(sessionToken, { writes: [write] });
    });

    test("当てたと返すこと", async () => {
      expect((await response.json<PushResults>()).results).toEqual([
        { writeId: write.id, result: "applied" },
      ]);
    });

    test("取りに行くと、アカウントの設定が返ること", async () => {
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      expect(withoutAccountWideChanges(pulled.changes)).toEqual([
        {
          sequence: expect.any(Number),
          kind: "account_settings",
          recordId: settingsId,
          record: { id: settingsId, sendsUsageData: false },
        },
      ]);
    });

    test("切り替えたあとの値を控えること", async () => {
      expect(
        await readRows(accountId, "SELECT sends_usage_data FROM account_setting_changes"),
      ).toEqual([{ sends_usage_data: 0 }]);
    });
  });

  describe("記録があるときに、あとから利用状況を切り替える書き込みを送ったとき", () => {
    beforeEach(async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateAccountSettingsWrite({ accountSettings: { sendsUsageData: false } })],
      });
      await pushSyncWrites(sessionToken, {
        writes: [updateAccountSettingsWrite({ accountSettings: { sendsUsageData: true } })],
      });
    });

    test("あとに受け取ったほうの値を1件だけ返すこと", async () => {
      const pulled = await (await pullSyncChanges(sessionToken)).json<PullResult>();
      expect(
        withoutAccountWideChanges(pulled.changes).map(({ record }) => record["sendsUsageData"]),
      ).toEqual([true]);
    });

    test("切り替えのたびに控えること", async () => {
      expect(
        await readRows(accountId, "SELECT sends_usage_data FROM account_setting_changes"),
      ).toEqual([{ sends_usage_data: 0 }, { sends_usage_data: 1 }]);
    });
  });

  describe("端末が振った ID が、記録の ID と違う切り替えを送ったとき", () => {
    beforeEach(async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateAccountSettingsWrite({ accountSettings: { id: firstDevice } })],
      });
      await pushSyncWrites(sessionToken, {
        writes: [
          updateAccountSettingsWrite({
            accountSettings: { id: secondDevice, sendsUsageData: true },
          }),
        ],
      });
    });

    test("アカウントの設定を1件のまま置き換えること", async () => {
      expect(
        await readRows(accountId, "SELECT id, sends_usage_data FROM account_settings"),
      ).toEqual([{ id: firstDevice, sends_usage_data: 1 }]);
    });
  });

  const pullSettings = async () =>
    (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
      .filter(({ kind }) => kind === "account_settings")
      .map(({ record }) => record);

  describe("記録が無いときに、食後のフィードバックの設定を送ったとき", () => {
    let write: ReturnType<typeof updateMealFeedbackSettingWrite>;
    let response: Response;
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      captureSpy = mockPostHogCaptureEndpointOk();
      await enableUsageEventSending(accountId);
      write = updateMealFeedbackSettingWrite(false, { accountSettingsId: settingsId });
      response = await pushSyncWrites(sessionToken, { writes: [write] });
    });

    test("当てたと返すこと", async () => {
      expect((await response.json<PushResults>()).results).toEqual([
        { writeId: write.id, result: "applied" },
      ]);
    });

    test("利用状況を送る既定のまま、設定が届くこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, showsMealFeedback: false },
      ]);
    });

    test("初めて答えた出来事を送ること", () => {
      expect(readSettingEvents(captureSpy)).toEqual([
        { shows_meal_feedback: false, was_answered: false, $geoip_disable: true },
      ]);
    });

    test("同じ値をもう一度送っても、変更と出来事を足さないこと", async () => {
      await pushSyncWrites(sessionToken, { writes: [updateMealFeedbackSettingWrite(false)] });
      expect({
        changes: await readRows(
          accountId,
          "SELECT shows_meal_feedback FROM meal_feedback_setting_changes",
        ),
        eventCount: readSettingEvents(captureSpy).length,
      }).toEqual({ changes: [{ shows_meal_feedback: 0 }], eventCount: 1 });
    });

    test("答えを変えると、あとの値が届き、答え直した出来事を送ること", async () => {
      await pushSyncWrites(sessionToken, { writes: [updateMealFeedbackSettingWrite(true)] });
      expect({
        settings: await pullSettings(),
        lastEvent: readSettingEvents(captureSpy).at(-1),
      }).toEqual({
        settings: [{ id: settingsId, sendsUsageData: true, showsMealFeedback: true }],
        lastEvent: { shows_meal_feedback: true, was_answered: true, $geoip_disable: true },
      });
    });
  });

  describe("利用状況をオフにしたあとに、食後のフィードバックの設定を送ったとき", () => {
    beforeEach(async () => {
      await pushSyncWrites(sessionToken, {
        writes: [
          updateAccountSettingsWrite({
            accountSettings: { id: settingsId, sendsUsageData: false },
          }),
          updateMealFeedbackSettingWrite(true),
        ],
      });
    });

    test("利用状況のオフを残すこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: false, showsMealFeedback: true },
      ]);
    });

    test("そのあと利用状況を切り替えても、食後のフィードバックの設定を残すこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateAccountSettingsWrite({ accountSettings: { sendsUsageData: true } })],
      });
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, showsMealFeedback: true },
      ]);
    });
  });

  describe("記録が無いときに、食事の記録忘れの通知をオフにしたとき", () => {
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      captureSpy = mockPostHogCaptureEndpointOk();
      await enableUsageEventSending(accountId);
      await pushSyncWrites(sessionToken, {
        writes: [updateMealReminderSettingWrite(false, { accountSettingsId: settingsId })],
      });
    });

    test("利用状況を送る既定のまま、設定が届くこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, remindsMeals: false },
      ]);
    });

    test("変えた出来事を送ること", () => {
      expect(readEvents(captureSpy, "meal_reminder_setting_changed")).toEqual([
        { reminds_meals: false, $geoip_disable: true },
      ]);
    });

    test("同じ値をもう一度送っても、出来事を足さないこと", async () => {
      await pushSyncWrites(sessionToken, { writes: [updateMealReminderSettingWrite(false)] });
      expect(readEvents(captureSpy, "meal_reminder_setting_changed")).toHaveLength(1);
    });

    test("オンに戻すと、ほかの設定を残して届くこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateMealFeedbackSettingWrite(false), updateMealReminderSettingWrite(true)],
      });
      expect((await pullSettings()).at(-1)).toEqual({
        id: settingsId,
        sendsUsageData: true,
        showsMealFeedback: false,
        remindsMeals: true,
      });
    });
  });

  describe("記録が無いときに、体重の記録忘れの通知をオフにしたとき", () => {
    let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
    beforeEach(async () => {
      captureSpy = mockPostHogCaptureEndpointOk();
      await enableUsageEventSending(accountId);
      await pushSyncWrites(sessionToken, {
        writes: [updateWeightReminderSettingWrite(false, { accountSettingsId: settingsId })],
      });
    });

    test("利用状況を送る既定のまま、設定が届くこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, remindsWeight: false },
      ]);
    });

    test("変えた出来事を送ること", () => {
      expect(readEvents(captureSpy, "weight_reminder_setting_changed")).toEqual([
        { reminds_weight: false, $geoip_disable: true },
      ]);
    });

    test("同じ値をもう一度送っても、出来事を足さないこと", async () => {
      await pushSyncWrites(sessionToken, { writes: [updateWeightReminderSettingWrite(false)] });
      expect(readEvents(captureSpy, "weight_reminder_setting_changed")).toHaveLength(1);
    });

    test("オンに戻すと、ほかの設定を残して届くこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateMealReminderSettingWrite(false), updateWeightReminderSettingWrite(true)],
      });
      expect((await pullSettings()).at(-1)).toEqual({
        id: settingsId,
        sendsUsageData: true,
        remindsMeals: false,
        remindsWeight: true,
      });
    });
  });

  describe("記録が無いときに、会話から覚えるかの設定を送ったとき", () => {
    beforeEach(async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updatePersonalNoteReadingSettingWrite(false, { accountSettingsId: settingsId })],
      });
    });

    test("利用状況を送る既定のまま、設定が届くこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, remembersFromConversation: false },
      ]);
    });

    test("同じ値をもう一度送っても、変更を足さないこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updatePersonalNoteReadingSettingWrite(false)],
      });
      expect(
        await readRows(
          accountId,
          "SELECT remembers_from_conversation FROM personal_note_reading_setting_changes",
        ),
      ).toEqual([{ remembers_from_conversation: 0 }]);
    });

    test("そのあと食後のフィードバックの設定を変えても、残すこと", async () => {
      await pushSyncWrites(sessionToken, { writes: [updateMealFeedbackSettingWrite(true)] });
      expect(await pullSettings()).toEqual([
        {
          id: settingsId,
          sendsUsageData: true,
          showsMealFeedback: true,
          remembersFromConversation: false,
        },
      ]);
    });
  });

  describe("記録が無いときに、病名なども覚えるかの設定を送ったとき", () => {
    beforeEach(async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateHealthConditionNoteSettingWrite(false, { accountSettingsId: settingsId })],
      });
    });

    test("利用状況を送る既定のまま、設定が届くこと", async () => {
      expect(await pullSettings()).toEqual([
        { id: settingsId, sendsUsageData: true, remembersHealthConditions: false },
      ]);
    });

    test("同じ値をもう一度送っても、変更を足さないこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updateHealthConditionNoteSettingWrite(false)],
      });
      expect(
        await readRows(
          accountId,
          "SELECT remembers_health_conditions FROM health_condition_note_setting_changes",
        ),
      ).toEqual([{ remembers_health_conditions: 0 }]);
    });

    test("そのあと会話から覚えるかの設定を変えても、残すこと", async () => {
      await pushSyncWrites(sessionToken, {
        writes: [updatePersonalNoteReadingSettingWrite(false)],
      });
      expect(await pullSettings()).toEqual([
        {
          id: settingsId,
          sendsUsageData: true,
          remembersFromConversation: false,
          remembersHealthConditions: false,
        },
      ]);
    });
  });
});

const readSettingEvents = (captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>) =>
  readEvents(captureSpy, "meal_feedback_setting_changed");

const readEvents = (captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>, name: string) =>
  readPostHogCapturedEvents(captureSpy)
    .filter(({ event }) => event === name)
    .map(({ properties }) => properties);
