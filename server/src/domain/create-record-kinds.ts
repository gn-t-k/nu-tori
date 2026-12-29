import { createAccountSettingsKind } from "../account-settings/domain/create-account-settings-kind";
import { createAiUtteranceKind } from "../ai-utterance/domain/create-ai-utterance-kind";
import { createAmountQuestionKind } from "../amount-question/domain/create-amount-question-kind";
import { createDailyGuideKind } from "../daily-guide/domain/create-daily-guide-kind";
import { createDishKind } from "../dish/domain/create-dish-kind";
import { createDishEstimationStatusKind } from "../dish-estimation-status/domain/create-dish-estimation-status-kind";
import { createExpenditureEstimateKind } from "../expenditure-estimate/domain/create-expenditure-estimate-kind";
import { createGoalKind } from "../goal/domain/create-goal-kind";
import { createIngredientKind } from "../ingredient/domain/create-ingredient-kind";
import { createMealKind } from "../meal/domain/create-meal-kind";
import { createMealEstimationStatusKind } from "../meal-estimation-status/domain/create-meal-estimation-status-kind";
import { createMealFeedbackKind } from "../meal-feedback/domain/create-meal-feedback-kind";
import { createMissingMealQuestionKind } from "../missing-meal-question/domain/create-missing-meal-question-kind";
import { createNoticeKind } from "../notice/domain/create-notice-kind";
import { createPersonalNoteKind } from "../personal-note/domain/create-personal-note-kind";
import { createPersonalNoteReadingKind } from "../personal-note-reading/domain/create-personal-note-reading-kind";
import { createSentTextKind } from "../sent-text/domain/create-sent-text-kind";
import { createSentTextStatusKind } from "../sent-text-status/domain/create-sent-text-status-kind";
import { createSubscriptionStatusKind } from "../subscription-status/domain/create-subscription-status-kind";
import { createUsualDishesKind } from "../usual-dishes/domain/create-usual-dishes-kind";
import { createUsualMealTimesKind } from "../usual-meal-times/domain/create-usual-meal-times-kind";
import { createUsualWeighingTimeKind } from "../usual-weighing-time/domain/create-usual-weighing-time-kind";
import { createWeeklyReviewKind } from "../weekly-review/domain/create-weekly-review-kind";
import { createWeightRecordKind } from "../weight-record/domain/create-weight-record-kind";
import { createWeightTrendKind } from "../weight-trend/domain/create-weight-trend-kind";
import type { RecordKindStores } from "./record-kind-stores";
import type { RecordType } from "./record-type";
import type { SyncRequestContext } from "./sync-request-context";
import type { RecordKind } from "./sync-ledger/record-kind";
import type { WriteBase } from "./sync-ledger/write-base";

export const createRecordKinds = (stores: RecordKindStores, request: SyncRequestContext) =>
  coveringRecordTypes([
    createAccountSettingsKind(stores.accountSettings),
    createAiUtteranceKind(stores, request.receivedAt),
    createAmountQuestionKind(stores, request.receivedAt),
    createDailyGuideKind(stores.dailyGuide),
    createDishKind(stores, request),
    createDishEstimationStatusKind(stores.dish, stores.dishEstimationStatus),
    createExpenditureEstimateKind(stores.expenditureEstimate),
    createGoalKind(stores.goal),
    createIngredientKind(stores, request.receivedAt),
    createMealKind(stores, request),
    createMealEstimationStatusKind(stores),
    createMealFeedbackKind(stores.meal, stores.mealFeedback),
    createMissingMealQuestionKind(stores.missingMealQuestion, request.receivedAt),
    createNoticeKind(stores.notice),
    createPersonalNoteKind(stores, request.receivedAt),
    createPersonalNoteReadingKind(stores, request.receivedAt),
    createSentTextKind(stores, request),
    createSentTextStatusKind(stores.sentText, stores.sentTextStatus),
    createSubscriptionStatusKind(stores.subscriptionStatus),
    createUsualDishesKind(stores),
    createUsualMealTimesKind(stores),
    createUsualWeighingTimeKind({
      store: stores.usualWeighingTime,
      weightRecordStore: stores.weightRecord,
      request,
    }),
    createWeeklyReviewKind(stores.weeklyReview),
    createWeightRecordKind({
      store: stores.weightRecord,
      findStartedOn: stores.firstSignIn.findStartedOn,
    }),
    createWeightTrendKind(stores.weightRecord),
  ] as const satisfies readonly RecordKind<RecordType, WriteBase, unknown, string, string>[]);

const coveringRecordTypes = <TKinds extends readonly { name: string }[]>(
  kinds: TKinds & (RecordType extends TKinds[number]["name"] ? unknown : never),
): TKinds => kinds;
