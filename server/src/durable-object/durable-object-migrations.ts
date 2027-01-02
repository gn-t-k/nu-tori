import createFirstSignIns from "../../durable-object-migrations/0001_create_first_sign_ins.sql";
import createSyncTables from "../../durable-object-migrations/0002_create_sync_tables.sql";
import createWeightRecordDeletions from "../../durable-object-migrations/0003_create_weight_record_deletions.sql";
import createAccountSettings from "../../durable-object-migrations/0004_create_account_settings.sql";
import createMealTables from "../../durable-object-migrations/0005_create_meal_tables.sql";
import createNoticeAndUsualWeighingTimeTables from "../../durable-object-migrations/0006_create_notice_and_usual_weighing_time_tables.sql";
import rebuildDishAndIngredientTables from "../../durable-object-migrations/0007_rebuild_dish_and_ingredient_tables.sql";
import createSentTextAndReplyTables from "../../durable-object-migrations/0008_create_sent_text_and_reply_tables.sql";
import createGoalTables from "../../durable-object-migrations/0009_create_goal_tables.sql";
import createWeeklyReviewAndGoalProgressTables from "../../durable-object-migrations/0010_create_weekly_review_and_goal_progress_tables.sql";
import createSubscriptionTables from "../../durable-object-migrations/0011_create_subscription_tables.sql";
import createLedgeredSubscriptionStatuses from "../../durable-object-migrations/0012_create_ledgered_subscription_statuses.sql";
import createSentTextClassificationCalls from "../../durable-object-migrations/0013_create_sent_text_classification_calls.sql";
import createWeightRecordCorrections from "../../durable-object-migrations/0014_create_weight_record_corrections.sql";
import createDishCopyTables from "../../durable-object-migrations/0015_create_dish_copy_tables.sql";
import rebuildIngredientTables from "../../durable-object-migrations/0016_rebuild_ingredient_tables.sql";
import createMealPhotoWaitExpirations from "../../durable-object-migrations/0017_create_meal_photo_wait_expirations.sql";
import createPersonalNoteTables from "../../durable-object-migrations/0018_create_personal_note_tables.sql";
import createMealFeedbackTables from "../../durable-object-migrations/0019_create_meal_feedback_tables.sql";
import createPersonalNoteReadingSettings from "../../durable-object-migrations/0020_create_personal_note_reading_settings.sql";
import createHealthConditionNoteSettings from "../../durable-object-migrations/0021_create_health_condition_note_settings.sql";
import createDishIngredientEditTables from "../../durable-object-migrations/0022_create_dish_ingredient_edit_tables.sql";
import createMealCorrectionTables from "../../durable-object-migrations/0023_create_meal_correction_tables.sql";
import createAmountQuestionTables from "../../durable-object-migrations/0024_create_amount_question_tables.sql";
import createMealReminderSettings from "../../durable-object-migrations/0025_create_meal_reminder_settings.sql";
import addUsualMealTimesChanges from "../../durable-object-migrations/0026_add_usual_meal_times_changes.sql";
import createWeightReminderSettings from "../../durable-object-migrations/0027_create_weight_reminder_settings.sql";
import createMissingMealQuestionTables from "../../durable-object-migrations/0028_create_missing_meal_question_tables.sql";
import createShopPublishedIngredientTables from "../../durable-object-migrations/0029_create_shop_published_ingredient_tables.sql";
import splitSyncRequestLogs from "../../durable-object-migrations/0030_split_sync_request_logs.sql";
import dropSyncRequestLogDeviceColumns from "../../durable-object-migrations/0031_drop_sync_request_log_device_columns.sql";
import createPluginRecordTables from "../../durable-object-migrations/0032_create_plugin_record_tables.sql";
import createPhotoConversationTables from "../../durable-object-migrations/0033_create_photo_conversation_tables.sql";
import createGoalRestTables from "../../durable-object-migrations/0034_create_goal_rest_tables.sql";
import type { DurableObjectMigration } from "./apply-durable-object-migrations";

export const durableObjectMigrations: readonly DurableObjectMigration[] = [
  { version: 1, sql: createFirstSignIns },
  { version: 2, sql: createSyncTables },
  { version: 3, sql: createWeightRecordDeletions },
  { version: 4, sql: createAccountSettings },
  { version: 5, sql: createMealTables },
  { version: 6, sql: createNoticeAndUsualWeighingTimeTables },
  { version: 7, sql: rebuildDishAndIngredientTables },
  { version: 8, sql: createSentTextAndReplyTables },
  { version: 9, sql: createGoalTables },
  { version: 10, sql: createWeeklyReviewAndGoalProgressTables },
  { version: 11, sql: createSubscriptionTables },
  { version: 12, sql: createLedgeredSubscriptionStatuses },
  { version: 13, sql: createSentTextClassificationCalls },
  { version: 14, sql: createWeightRecordCorrections },
  { version: 15, sql: createDishCopyTables },
  { version: 16, sql: rebuildIngredientTables },
  { version: 17, sql: createMealPhotoWaitExpirations },
  { version: 18, sql: createPersonalNoteTables },
  { version: 19, sql: createMealFeedbackTables },
  { version: 20, sql: createPersonalNoteReadingSettings },
  { version: 21, sql: createHealthConditionNoteSettings },
  { version: 22, sql: createDishIngredientEditTables },
  { version: 23, sql: createMealCorrectionTables },
  { version: 24, sql: createAmountQuestionTables },
  { version: 25, sql: createMealReminderSettings },
  { version: 26, sql: addUsualMealTimesChanges },
  { version: 27, sql: createWeightReminderSettings },
  { version: 28, sql: createMissingMealQuestionTables },
  { version: 29, sql: createShopPublishedIngredientTables },
  { version: 30, sql: splitSyncRequestLogs },
  { version: 31, sql: dropSyncRequestLogDeviceColumns },
  { version: 32, sql: createPluginRecordTables },
  { version: 33, sql: createPhotoConversationTables },
  { version: 34, sql: createGoalRestTables },
];
