import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import type { DailyGuide } from "../../../daily-guide/domain/daily-guide";
import type { Dish } from "../../../dish/domain/dish";
import type { ExpenditureEstimate } from "../../../expenditure-estimate/domain/expenditure-estimate";
import type { Goal } from "../../../goal/domain/goal";
import type { Ingredient } from "../../../ingredient/domain/ingredient";
import type { Meal } from "../../../meal/domain/meal";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type { WeeklyReview } from "../../../weekly-review/domain/weekly-review";
import type { SentText } from "../../../sent-text/domain/sent-text";
import type { WeightRecord } from "../../../weight-record/domain/weight-record";
import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";
import type { MealEstimationProgress } from "../reply-context";

export type ReplyContextSource = {
  sentText: SentText;
  sentTexts: readonly {
    sentText: SentText;
    replyRequest: { aiUtterance: AiUtterance | undefined } | undefined;
  }[];
  meals: readonly ReplyContextSourceMeal[];
  weightRecords: readonly WeightRecord[];
  weightTrend: WeightTrend;
  weightRecordDays: readonly string[];
  goals: readonly Goal[];
  dailyGuides: readonly DailyGuide[];
  expenditureEstimates: readonly ExpenditureEstimate[];
  latestWeeklyReview: WeeklyReview | undefined;
  personalNotes: readonly PersonalNote[];
};

export type ReplyContextSourceMeal = {
  meal: Meal;
  estimation: MealEstimationProgress;
  dishes: readonly { dish: Dish; ingredients: readonly Ingredient[] }[];
};
