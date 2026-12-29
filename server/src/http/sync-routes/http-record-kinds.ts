import { accountSettingsHttpKind } from "../../account-settings/http/account-settings-http-kind";
import { aiUtteranceHttpKind } from "../../ai-utterance/http/ai-utterance-http-kind";
import { amountQuestionHttpKind } from "../../amount-question/http/amount-question-http-kind";
import { dailyGuideHttpKind } from "../../daily-guide/http/daily-guide-http-kind";
import { dishHttpKind } from "../../dish/http/dish-http-kind";
import { dishEstimationStatusHttpKind } from "../../dish-estimation-status/http/dish-estimation-status-http-kind";
import type { RecordType } from "../../domain/record-type";
import { expenditureEstimateHttpKind } from "../../expenditure-estimate/http/expenditure-estimate-http-kind";
import { goalHttpKind } from "../../goal/http/goal-http-kind";
import { ingredientHttpKind } from "../../ingredient/http/ingredient-http-kind";
import { mealHttpKind } from "../../meal/http/meal-http-kind";
import { mealEstimationStatusHttpKind } from "../../meal-estimation-status/http/meal-estimation-status-http-kind";
import { mealFeedbackHttpKind } from "../../meal-feedback/http/meal-feedback-http-kind";
import { missingMealQuestionHttpKind } from "../../missing-meal-question/http/missing-meal-question-http-kind";
import { noticeHttpKind } from "../../notice/http/notice-http-kind";
import { personalNoteHttpKind } from "../../personal-note/http/personal-note-http-kind";
import { personalNoteReadingHttpKind } from "../../personal-note-reading/http/personal-note-reading-http-kind";
import { sentTextHttpKind } from "../../sent-text/http/sent-text-http-kind";
import { sentTextStatusHttpKind } from "../../sent-text-status/http/sent-text-status-http-kind";
import { subscriptionStatusHttpKind } from "../../subscription-status/http/subscription-status-http-kind";
import { usualDishesHttpKind } from "../../usual-dishes/http/usual-dishes-http-kind";
import { usualMealTimesHttpKind } from "../../usual-meal-times/http/usual-meal-times-http-kind";
import { usualWeighingTimeHttpKind } from "../../usual-weighing-time/http/usual-weighing-time-http-kind";
import { weeklyReviewHttpKind } from "../../weekly-review/http/weekly-review-http-kind";
import { weightRecordHttpKind } from "../../weight-record/http/weight-record-http-kind";
import { weightTrendHttpKind } from "../../weight-trend/http/weight-trend-http-kind";
import type { HttpRecordKind } from "./http-record-kind";

export const httpRecordKinds = {
  account_settings: accountSettingsHttpKind,
  ai_utterance: aiUtteranceHttpKind,
  amount_question: amountQuestionHttpKind,
  daily_guide: dailyGuideHttpKind,
  dish: dishHttpKind,
  dish_estimation_status: dishEstimationStatusHttpKind,
  expenditure_estimate: expenditureEstimateHttpKind,
  goal: goalHttpKind,
  ingredient: ingredientHttpKind,
  meal: mealHttpKind,
  meal_estimation_status: mealEstimationStatusHttpKind,
  meal_feedback: mealFeedbackHttpKind,
  missing_meal_question: missingMealQuestionHttpKind,
  notice: noticeHttpKind,
  personal_note: personalNoteHttpKind,
  personal_note_reading: personalNoteReadingHttpKind,
  sent_text: sentTextHttpKind,
  sent_text_status: sentTextStatusHttpKind,
  subscription_status: subscriptionStatusHttpKind,
  usual_dishes: usualDishesHttpKind,
  usual_meal_times: usualMealTimesHttpKind,
  usual_weighing_time: usualWeighingTimeHttpKind,
  weekly_review: weeklyReviewHttpKind,
  weight_record: weightRecordHttpKind,
  weight_trend: weightTrendHttpKind,
} as const satisfies { [K in RecordType]: HttpRecordKind };
