import type {
  DailyGuideLimitType,
  DailyGuideMainReason,
} from "../../daily-guide/domain/daily-guide";
import type { DailyGuideAmounts } from "../../daily-guide/domain/daily-guide-amounts";
import type { DaySituation } from "../../day-situation/domain";
import type { DayOfWeek } from "../../domain/day-of-week";
import type { RecordId } from "../../domain/record-id";
import type { Pace } from "../../goal/domain/compute-pace";
import type { GoalDirection } from "../../goal/domain/goal-direction";
import type { MainNutrients } from "../../ingredient/domain/main-nutrients";
import type { NutrientAmount } from "../../ingredient/domain/nutrient-amount";
import type { MealEstimationProgress } from "../../meal/domain/meal-contents";
import type { RecentMealDay } from "../../meal/domain/select-recent-meals";
import type { WeeklyReviewDeferralReason } from "../../weekly-review/domain/weekly-review";
import type { CorrectableMeal } from "./correctable-meal";
import type { dishScreenSupplementaryNutrientNames } from "./dish-screen-supplementary-nutrient-names";

// 返事を作るときに AI に渡す文脈。並べる順は、変わらない指示 → 文脈の窓 → 構造化した値 → 新しい発言（キャッシュが効く順）。
export type ReplyContext = {
  window: readonly ReplyContextWindowEntry[];
  structuredValues: ReplyContextStructuredValues;
  newUtterance: { at: string; body: string; photoIds: readonly RecordId[] };
};

export type ReplyContextWindowEntry =
  | { type: "user_utterance"; at: string; body: string; photoIds: readonly RecordId[] }
  | { type: "ai_utterance"; at: string; body: string }
  | {
      type: "meal_recorded";
      at: string;
      mealId: RecordId;
      eatenAt: string;
      dishNames: readonly string[];
    }
  | { type: "meal_feedback"; at: string; mealId: RecordId; body: string }
  | { type: "weight_recorded"; at: string; weightKg: number };

export type ReplyContextStructuredValues = {
  sentAt: { at: string; dayOfWeek: DayOfWeek };
  todayMeals: readonly {
    mealId: RecordId;
    eatenAt: string;
    estimation: MealEstimationProgress;
    dishes: readonly ReplyContextDish[];
  }[];
  todayNutrients: ReplyContextNutrients | undefined;
  daySituation: ReplyContextDaySituation;
  yesterdayMeals: readonly { mealId: RecordId; eatenAt: string; dishNames: readonly string[] }[];
  unrepeatableMeals: readonly { eatenAt: string; dishNames: readonly string[] }[];
  previousDays: readonly (
    | { calendarDay: string; recorded: false }
    | { calendarDay: string; recorded: true; nutrients: ReplyContextNutrients }
  )[];
  weeklyWeightTrend: readonly { firstDay: string; lastDay: string; trendKg: number | undefined }[];
  lastWeightRecord: { at: string; weightKg: number } | undefined;
  goal: ReplyContextGoal | undefined;
  personalNotes: readonly string[];
  correctableMeals: readonly CorrectableMeal[] | undefined;
  userEditedMeals: readonly ReplyContextUserEditedMeal[];
};

export type ReplyContextUserEditedMeal = {
  mealId: RecordId;
  day: RecentMealDay;
  eatenAt: string;
  lastEditedAt: string;
  editedItems: readonly ReplyContextEditedItem[];
};

export type ReplyContextEditedItem =
  | { type: "eaten_at" }
  | { type: "dish"; name: string; quantity: ReplyContextDish["quantity"] }
  | {
      type: "ingredient";
      dishName: string;
      name: string;
      quantity: { value: number; unit: string };
    };

export type ReplyContextDaySituation = Pick<
  DaySituation,
  "unrecordedSlots" | "dayTotal" | "guide" | "upcoming"
>;

export type ReplyContextGoal = {
  direction: GoalDirection;
  deadlineOn: string | undefined;
  targetWeightKg: number;
  restResumesOn: string | undefined;
  dailyGuide: DailyGuideAmounts | undefined;
  expenditureKcal: number | undefined;
  latestWeeklyReview: ReplyContextWeeklyReview | undefined;
  pace: Pace | undefined;
};

export type ReplyContextWeeklyReview =
  | { type: "deferred"; effectiveOn: string; reason: WeeklyReviewDeferralReason }
  | {
      type: "reviewed";
      effectiveOn: string;
      limitHits: readonly DailyGuideLimitType[];
      mainReason: DailyGuideMainReason;
      dailyGuideChangeKcal: number;
      expenditureChangeKcal: number;
    };

export type ReplyContextDish = {
  name: string;
  quantity: { value: number; unit: string } | undefined;
  nutrients: ReplyContextNutrients;
};

export type ReplyContextNutrients = MainNutrients & {
  supplementary: Readonly<Record<SupplementaryNutrientName, NutrientAmount>>;
};

export type SupplementaryNutrientName = (typeof dishScreenSupplementaryNutrientNames)[number];
