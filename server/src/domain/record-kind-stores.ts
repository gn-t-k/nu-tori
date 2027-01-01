import type { AccountSettingsStore } from "../account-settings/domain/account-settings-store";
import type { AiUtteranceStore } from "../ai-utterance/domain/ai-utterance-store";
import type { CorrectedDishSnapshotStore } from "../ai-utterance/domain/corrected-dish-snapshot-store";
import type { AmountQuestionStore } from "../amount-question/domain/amount-question-store";
import type { DailyGuideStore } from "../daily-guide/domain/daily-guide-store";
import type { DishStore } from "../dish/domain/dish-store";
import type { DishEstimationStatusStore } from "../dish-estimation-status/domain/dish-estimation-status-store";
import type { EstimationScheduleStore } from "../estimation/domain/estimation-schedule-store";
import type { EstimationStore } from "../estimation/domain/estimation-store";
import type { EstimationWrites } from "../estimation/domain/estimation-writes";
import type { ExpenditureEstimateStore } from "../expenditure-estimate/domain/expenditure-estimate-store";
import type { GoalStore } from "../goal/domain/goal-store";
import type { IngredientStore } from "../ingredient/domain/ingredient-store";
import type { MealPhotoStore } from "../meal/domain/meal-photo-store";
import type { MealStore } from "../meal/domain/meal-store";
import type { MealEstimationStatusStore } from "../meal-estimation-status/domain/meal-estimation-status-store";
import type { MealFeedbackStore } from "../meal-feedback/domain/meal-feedback-store";
import type { MissingMealQuestionStore } from "../missing-meal-question/domain/missing-meal-question-store";
import type { NoticeStore } from "../notice/domain/notice-store";
import type { PersonalNoteStore } from "../personal-note/domain/personal-note-store";
import type { PersonalNoteReadingStore } from "../personal-note-reading/domain/personal-note-reading-store";
import type { PhotoConversationStore } from "../photo-conversation/domain/photo-conversation-store";
import type { ReplyStore } from "../reply/domain/reply-store";
import type { ReplyWrites } from "../reply/domain/reply-writes";
import type { SentTextStore } from "../sent-text/domain/sent-text-store";
import type { SentTextStatusStore } from "../sent-text-status/domain/sent-text-status-store";
import type { SubscriptionStatusStore } from "../subscription-status/domain/subscription-status-store";
import type { LatestAppVersionStore } from "./latest-app-version-store";
import type { LatestTimeZoneStore } from "./latest-time-zone-store";
import type { FirstSignInStore } from "./record-first-sign-in";
import type { UsualWeighingTimeStore } from "../usual-weighing-time/domain/usual-weighing-time-store";
import type { RecordChangeTarget } from "./sync-ledger/record-change-target";
import type { WeeklyReviewStore } from "../weekly-review/domain/weekly-review-store";
import type { WeightRecordStore } from "../weight-record/domain/weight-record-store";
import type { EstimationAddedRecordType } from "../estimation/domain/estimation-added-record-type";

export type RecordKindStores = {
  accountSettings: AccountSettingsStore;
  aiUtterance: AiUtteranceStore;
  amountQuestion: AmountQuestionStore;
  correctedDishSnapshot: CorrectedDishSnapshotStore;
  dailyGuide: DailyGuideStore;
  dish: DishStore;
  dishEstimationStatus: DishEstimationStatusStore;
  expenditureEstimate: ExpenditureEstimateStore;
  goal: GoalStore;
  ingredient: IngredientStore;
  meal: MealStore;
  mealEstimationStatus: MealEstimationStatusStore;
  mealFeedback: MealFeedbackStore;
  missingMealQuestion: MissingMealQuestionStore;
  notice: NoticeStore;
  personalNote: PersonalNoteStore;
  personalNoteReading: PersonalNoteReadingStore;
  sentText: SentTextStore;
  sentTextStatus: SentTextStatusStore;
  subscriptionStatus: SubscriptionStatusStore;
  usualWeighingTime: UsualWeighingTimeStore;
  weeklyReview: WeeklyReviewStore;
  weightRecord: WeightRecordStore;
  firstSignIn: FirstSignInStore;
  latestAppVersion: LatestAppVersionStore;
  latestTimeZone: LatestTimeZoneStore;
  mealPhoto: MealPhotoStore;
  photoConversation: PhotoConversationStore;
  estimationSchedule: EstimationScheduleStore;
  estimation: EstimationStore;
  reply: ReplyStore;
  writeEstimationEvents: <T>(
    addChange: (change: RecordChangeTarget<EstimationAddedRecordType>) => void,
    run: (writes: EstimationWrites) => T,
  ) => T;
  writeReplyEvents: <T>(
    addChange: (change: RecordChangeTarget<"sent_text_status" | "ai_utterance">) => void,
    run: (writes: ReplyWrites) => T,
  ) => T;
};
