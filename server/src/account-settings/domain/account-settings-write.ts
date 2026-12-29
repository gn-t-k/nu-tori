import type { AccountSettings } from "./account-settings";

export type AccountSettingsWrite =
  | {
      id: string;
      type: "update_account_settings";
      accountSettings: Pick<AccountSettings, "id" | "sendsUsageData">;
    }
  // 端末が古い sendsUsageData を持ったまま送っても、利用状況の設定を巻き戻さないよう、書き込みを分ける
  | {
      id: string;
      type: "update_meal_feedback_setting";
      accountSettings: { id: AccountSettings["id"]; showsMealFeedback: boolean };
    }
  | {
      id: string;
      type: "update_personal_note_reading_setting";
      accountSettings: { id: AccountSettings["id"]; remembersFromConversation: boolean };
    }
  | {
      id: string;
      type: "update_health_condition_note_setting";
      accountSettings: { id: AccountSettings["id"]; remembersHealthConditions: boolean };
    }
  | {
      id: string;
      type: "update_meal_reminder_setting";
      accountSettings: { id: AccountSettings["id"]; remindsMeals: boolean };
    }
  | {
      id: string;
      type: "update_weight_reminder_setting";
      accountSettings: { id: AccountSettings["id"]; remindsWeight: boolean };
    };
