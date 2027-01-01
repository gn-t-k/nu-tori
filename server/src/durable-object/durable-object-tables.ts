import { accountSettingsTables } from "../account-settings/durable-object/account-settings-tables";
import { aiUtteranceTables } from "../ai-utterance/durable-object/ai-utterance-tables";
import { correctedDishSnapshotTables } from "../ai-utterance/durable-object/corrected-dish-snapshot-tables";
import { amountQuestionTables } from "../amount-question/durable-object/amount-question-tables";
import { dailyGuideTables } from "../daily-guide/durable-object/daily-guide-tables";
import { dishTables } from "../dish/durable-object/dish-tables";
import { estimationTables } from "../estimation/durable-object/estimation-tables";
import { expenditureEstimateTables } from "../expenditure-estimate/durable-object/expenditure-estimate-tables";
import { goalTables } from "../goal/durable-object/goal-tables";
import { ingredientTables } from "../ingredient/durable-object/ingredient-tables";
import { mealPhotoTables } from "../meal/durable-object/meal-photo-tables";
import { mealTables } from "../meal/durable-object/meal-tables";
import { mealFeedbackTables } from "../meal-feedback/durable-object/meal-feedback-tables";
import { missingMealQuestionTables } from "../missing-meal-question/durable-object/missing-meal-question-tables";
import { noticeTables } from "../notice/durable-object/notice-tables";
import { personalNoteTables } from "../personal-note/durable-object/personal-note-tables";
import { personalNoteReadingTables } from "../personal-note-reading/durable-object/personal-note-reading-tables";
import { photoConversationTables } from "../photo-conversation/durable-object/photo-conversation-tables";
import { replyTables } from "../reply/durable-object/reply-tables";
import { sentTextTables } from "../sent-text/durable-object/sent-text-tables";
import { subscriptionTables } from "../subscription/durable-object/subscription-tables";
import { subscriptionStatusTables } from "../subscription-status/durable-object/subscription-status-tables";
import { termsAgreementTables } from "../terms-agreement/durable-object/terms-agreement-tables";
import { usualWeighingTimeTables } from "../usual-weighing-time/durable-object/usual-weighing-time-tables";
import { weeklyReviewTables } from "../weekly-review/durable-object/weekly-review-tables";
import { weightRecordTables } from "../weight-record/durable-object/weight-record-tables";
import { firstSignInTables } from "./first-sign-in-tables";
import { syncLedgerTables } from "./sync-ledger-tables";

export const durableObjectTables = {
  ...firstSignInTables,
  ...syncLedgerTables,
  ...weightRecordTables,
  ...accountSettingsTables,
  ...mealTables,
  ...mealPhotoTables,
  ...mealFeedbackTables,
  ...amountQuestionTables,
  ...missingMealQuestionTables,
  ...estimationTables,
  ...dishTables,
  ...ingredientTables,
  ...noticeTables,
  ...usualWeighingTimeTables,
  ...sentTextTables,
  ...photoConversationTables,
  ...replyTables,
  ...aiUtteranceTables,
  ...correctedDishSnapshotTables,
  ...goalTables,
  ...expenditureEstimateTables,
  ...dailyGuideTables,
  ...weeklyReviewTables,
  ...subscriptionTables,
  ...subscriptionStatusTables,
  ...termsAgreementTables,
  ...personalNoteTables,
  ...personalNoteReadingTables,
};
