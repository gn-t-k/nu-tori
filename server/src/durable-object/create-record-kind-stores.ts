import { drizzle } from "drizzle-orm/durable-sqlite";
import { createAccountSettingsStore } from "../account-settings/durable-object/create-account-settings-store";
import { createAiUtteranceStore } from "../ai-utterance/durable-object/create-ai-utterance-store";
import { createCorrectedDishSnapshotStore } from "../ai-utterance/durable-object/create-corrected-dish-snapshot-store";
import { createAmountQuestionStore } from "../amount-question/durable-object/create-amount-question-store";
import { createDailyGuideStore } from "../daily-guide/durable-object/create-daily-guide-store";
import type { RecordKindStores } from "../domain/record-kind-stores";
import { writeEstimationEvents } from "../estimation/domain/write-estimation-events";
import { createExpenditureEstimateStore } from "../expenditure-estimate/durable-object/create-expenditure-estimate-store";
import { createGoalStore } from "../goal/durable-object/create-goal-store";
import { createIngredientStore } from "../ingredient/durable-object/create-ingredient-store";
import { createMealPhotoStore } from "../meal/durable-object/create-meal-photo-store";
import { createMealFeedbackStore } from "../meal-feedback/durable-object/create-meal-feedback-store";
import { createMissingMealQuestionStore } from "../missing-meal-question/durable-object/create-missing-meal-question-store";
import { createNoticeStore } from "../notice/durable-object/create-notice-store";
import { createPersonalNoteStore } from "../personal-note/durable-object/create-personal-note-store";
import { createPersonalNoteReadingStore } from "../personal-note-reading/durable-object/create-personal-note-reading-store";
import { createPhotoConversationStore } from "../photo-conversation/durable-object/create-photo-conversation-store";
import { writeReplyEvents } from "../reply/domain/write-reply-events";
import { createReplyStore } from "../reply/durable-object/create-reply-store";
import { createEventWriteStores } from "./create-event-write-stores";
import { createFirstSignInStore } from "./create-first-sign-in-store";
import { createLatestAppVersionStore } from "./create-latest-app-version-store";
import { createLatestTimeZoneStore } from "./create-latest-time-zone-store";
import { createSubscriptionStatusStore } from "../subscription-status/durable-object/create-subscription-status-store";
import { createUsualWeighingTimeStore } from "../usual-weighing-time/durable-object/create-usual-weighing-time-store";
import { createWeeklyReviewStore } from "../weekly-review/durable-object/create-weekly-review-store";
import { createWeightRecordStore } from "../weight-record/durable-object/create-weight-record-store";

export const createRecordKindStores = (
  storage: DurableObjectStorage,
  account: Parameters<typeof createSubscriptionStatusStore>[1],
): RecordKindStores => {
  const db = drizzle(storage);
  const {
    meal,
    mealEstimationStatus,
    estimationEventWrite,
    estimationSchedule,
    estimation,
    dish,
    dishEstimationStatus,
    sentText,
    sentTextStatus,
    replyEventWrite,
  } = createEventWriteStores(db);
  return {
    accountSettings: createAccountSettingsStore(db),
    aiUtterance: createAiUtteranceStore(db),
    amountQuestion: createAmountQuestionStore(db),
    correctedDishSnapshot: createCorrectedDishSnapshotStore(db),
    dailyGuide: createDailyGuideStore(db),
    dish,
    dishEstimationStatus,
    expenditureEstimate: createExpenditureEstimateStore(db),
    goal: createGoalStore(db),
    ingredient: createIngredientStore(db),
    meal,
    mealEstimationStatus,
    mealFeedback: createMealFeedbackStore(db),
    missingMealQuestion: createMissingMealQuestionStore(db),
    notice: createNoticeStore(db),
    personalNote: createPersonalNoteStore(db),
    personalNoteReading: createPersonalNoteReadingStore(db),
    sentText,
    sentTextStatus,
    subscriptionStatus: createSubscriptionStatusStore(db, account),
    usualWeighingTime: createUsualWeighingTimeStore(db),
    weeklyReview: createWeeklyReviewStore(db),
    weightRecord: createWeightRecordStore(db),
    firstSignIn: createFirstSignInStore(db),
    latestAppVersion: createLatestAppVersionStore(db),
    latestTimeZone: createLatestTimeZoneStore(db),
    mealPhoto: createMealPhotoStore(db),
    photoConversation: createPhotoConversationStore(db),
    estimationSchedule,
    estimation,
    reply: createReplyStore(db),
    writeEstimationEvents: (addChange, run) =>
      writeEstimationEvents(
        {
          meal,
          mealEstimationStatus,
          dish,
          dishEstimationStatus,
          estimationEventWrite,
          estimation,
          estimationSchedule,
        },
        addChange,
        run,
      ),
    writeReplyEvents: (addChange, run) =>
      writeReplyEvents({ sentText, sentTextStatus, replyEventWrite }, addChange, run),
  };
};
