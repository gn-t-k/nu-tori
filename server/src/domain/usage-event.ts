import type { EstimationAttemptOutcome } from "../estimation/domain/estimation-attempt-outcome";
import type { EstimationDeferralReason } from "../estimation/domain/estimation-deferral-reason";
import type { TokenUsage } from "./token-usage";
import type { IngredientNutrientSource } from "../ingredient/domain/ingredient";
import type { CorrectedMealInput } from "../meal/domain/find-corrected-meal-input";
import type { MealReceivedEntry } from "../meal/domain/meal-received-entry";
import type { MealPhotoReceiptFailedError } from "./receive-meal-photo";
import type { MealFeedbackOutcome } from "../meal-feedback/domain/meal-feedback-outcome";
import type { DailyGuideLimitType, DailyGuideMainReason } from "../daily-guide/domain/daily-guide";
import type { InitialExpenditureSource } from "../expenditure-estimate/domain/expenditure-estimate";
import type { GoalRestLength } from "../goal/domain/goal-rest";
import type { WeightChangeDirection } from "../goal/domain/weight-change-direction";
import type { GoalDirection } from "../goal/domain/goal-direction";
import type { PacePlan } from "../goal/domain/goal";
import type { ClassificationLabel } from "../reply/domain/conversation-provider";
import type { ReplyAttemptOutcome } from "../reply/domain/reply-attempt-outcome";
import type { SentTextClassification } from "../sent-text/domain/sent-text-classification";
import type { WeeklyReviewDeferralReason } from "../weekly-review/domain/weekly-review";
import type {
  ReplyFailureReason,
  ReplyHaltReason,
} from "../sent-text-status/domain/sent-text-status";
import type { RecordType } from "./record-type";
import type { RejectionReason } from "./rejection-reason";
import type { WriteKind } from "./sync-ledger/write-kind";

export type UsageEvent =
  | {
      name: "sync_write_rejected";
      writeKind: WriteKind;
      recordType: RecordType;
      reason: RejectionReason;
    }
  | ({
      name: "meal_received";
      minutesFromEatenToSent: number;
      mealCountOfDay: number;
      hasCaption: boolean;
    } & MealReceivedEntry)
  | {
      name: "meal_photo_receipt_failed";
      stage: MealPhotoReceiptFailedError["stage"];
    }
  | {
      name: "estimation_attempt_ended";
      result: EstimationAttemptOutcome["result"];
      identifyDishesUsage: TokenUsage | undefined;
      matchShopItemsUsage: TokenUsage | undefined;
      matchIngredientsUsage: TokenUsage | undefined;
    }
  | {
      name: "estimation_ended";
      trigger: "photo" | "text" | "dish_renamed" | "dish_added" | "ingredient_added";
      finalStatus: "estimated" | "no_dishes" | "failed" | "meal_deleted" | "dish_deleted";
      retryCount: number;
      dishCount: number;
      ingredientCount: number;
      nutritionLabelIngredientCount: number;
      shopPublishedIngredientCount: number;
      foodCompositionIngredientCount: number;
      estimatedIngredientCount: number;
      secondsFromReceivedToEnded: number;
      providerErrorTypes: string[];
    }
  | {
      // 本文は含めない（#419 の「観測」）
      name: "sent_text_classified";
      result: SentTextClassification;
      providerResult: ClassificationLabel | "failed";
      usage: TokenUsage | undefined;
      secondsFromReceivedToClassified: number;
      providerErrorType: string | undefined;
    }
  | {
      name: "photos_classified";
      result: SentTextClassification;
      providerResult: ClassificationLabel | "failed" | "not_called";
      hasCaption: boolean;
      photoCount: number;
      usage: TokenUsage | undefined;
      providerErrorType: string | undefined;
    }
  | {
      name: "conversation_photos_recorded_as_meal";
      mealCount: number;
    }
  | {
      name: "sent_text_classification_skipped";
      reason: ReplyHaltReason;
    }
  | {
      // 本文は含めない（#419 の「観測」）
      name: "reply_attempt_ended";
      result: ReplyAttemptOutcome["result"];
      usage: ReplyAttemptOutcome["usage"];
      providerErrorType: string | undefined;
    }
  | {
      // 本文は含めない（#419 の「観測」）
      name: "reply_generation_ended";
      finalStatus: "replied" | "failed";
      failureReason: ReplyFailureReason | undefined;
      retryCount: number;
      referencedMealCount: number;
      secondsFromRequestedToEnded: number;
      providerErrorTypes: string[];
    }
  | {
      name: "reply_request_halted";
      reason: ReplyHaltReason;
    }
  | {
      name: "estimation_deferred";
      reason: EstimationDeferralReason;
    }
  | {
      // 理由が purchase の取引を初めて書いたとき。Production の環境の取引だけ。商品の ID・価格・取引の ID・購入者のトークンは含めない（#647 の「観測」）
      name: "subscription_started";
      purchasedDuringFreeTrial: boolean;
      rebuiltAccount: boolean;
    }
  | {
      name: "subscription_renewed";
    }
  | {
      name: "subscription_expired";
      hasPurchased: boolean;
      byRevocation: boolean;
      rebuiltAccount: boolean;
    }
  | {
      // 体重・目標体重・kcal の値は含めない（#523 の「観測」）
      name: "goal_decision_recorded";
      direction: GoalDirection;
      isFirstGoal: boolean;
      chosenPlan: PacePlan | "maintain";
      hadSlowedProposal: boolean;
      rejectedCustomTargetWeightCount: number;
      expenditureSource: InitialExpenditureSource | "previous";
      limitHits: DailyGuideLimitType[];
    }
  | ({
      // 体重・kcal の値は含めず、推定消費カロリーは差だけを送る（#613 の「観測」）
      name: "weekly_review";
      initialExpenditureSource: InitialExpenditureSource | undefined;
      expenditureChangeFromInitialKcal: number | undefined;
      reviewedWeekCount: number;
    } & (
      | { outcome: "deferred"; deferralReason: WeeklyReviewDeferralReason }
      | {
          outcome: "reviewed";
          limitHits: DailyGuideLimitType[];
          mainReason: DailyGuideMainReason;
          expenditureChangeKcal: number;
          deviationKg: number;
          gain: number;
          recordedMealDayCount: number;
          weightChangeDayCount: number;
          hitAdjustmentLimit: boolean;
        }
    ))
  | {
      // 体重・目標体重の値は含めない（#613 の「観測」）
      name: "goal_achieved";
      daysFromStart: number;
      daysUntilDeadline: number;
    }
  | {
      // 体重・目標体重の値は含めない（#613 の「観測」）
      name: "goal_deadline_confirmed";
      differenceFromTargetKg: number;
      achieved: boolean;
    }
  | {
      name: "goal_rest_started";
      direction: WeightChangeDirection;
      days: GoalRestLength;
    }
  | {
      name: "goal_rest_ended";
      restedDays: number;
    }
  | {
      name: "goal_moved_to_maintenance";
      daysAfterDeadline: number;
    }
  | {
      // 本文は含めない（ADR-0017）
      name: "meal_feedback_ended";
      result: MealFeedbackOutcome["result"];
      usage: TokenUsage | undefined;
      providerErrorType: string | undefined;
    }
  | {
      name: "meal_feedback_setting_changed";
      showsMealFeedback: boolean;
      wasAnswered: boolean;
    }
  | {
      name: "meal_reminder_setting_changed";
      remindsMeals: boolean;
    }
  | {
      name: "weight_reminder_setting_changed";
      remindsWeight: boolean;
    }
  | {
      name: "amount_question_asked";
    }
  | {
      name: "amount_question_answered";
      ratio: number;
    }
  | {
      name: "missing_meal_question_asked";
    }
  | {
      name: "missing_meal_question_answered";
    }
  | {
      name: "sync_pending_writes_reported";
      pendingWriteCount: number;
      oldestPendingWriteAgeSeconds: number;
    }
  | {
      // 推定し直しを当てた料理を、また直した・消したとき（#332 の「観測」）
      name: "reestimated_dish_edited";
      action: "corrected" | "deleted";
      secondsFromReestimationEnded: number;
    }
  | ({
      // 量の出どころが推定の量を直す書き込みを当てたとき（#332 の「観測」）
      name: "estimated_quantity_corrected";
      mealInput: CorrectedMealInput;
      ratio: number;
    } & (
      | { target: "dish" }
      | { target: "ingredient"; ingredientNutrientSource: IngredientNutrientSource["type"] }
    ));
