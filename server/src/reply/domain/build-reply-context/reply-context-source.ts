import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import type { DailyGuide } from "../../../daily-guide/domain/daily-guide";
import type { DaySituationSource } from "../../../day-situation/domain";
import type { RecordId } from "../../../domain/record-id";
import type { ExpenditureEstimate } from "../../../expenditure-estimate/domain/expenditure-estimate";
import type { Goal } from "../../../goal/domain/goal";
import type { MealContents } from "../../../meal/domain/meal-contents";
import type { MealUserEdit } from "../../../meal/domain/meal-user-edit";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type { WeeklyReview } from "../../../weekly-review/domain/weekly-review";
import type { SentTextRecord } from "../../../sent-text/domain/sent-text-record";
import type { WeightRecord } from "../../../weight-record/domain/weight-record";
import type { WeightTrend } from "../../../weight-trend/domain/weight-trend";

export type ReplyContextSource = {
  sentText: SentTextRecord;
  showsMealCorrections: boolean;
  sentTexts: readonly {
    sentText: SentTextRecord;
    replyRequest: { aiUtterance: AiUtterance | undefined } | undefined;
  }[];
  answeredAiUtterance: AiUtterance | undefined;
  meals: readonly MealContents[];
  userEdits: readonly MealUserEdit[];
  daySource: DaySituationSource;
  mealFeedbacks: readonly { mealId: RecordId; body: string; writtenAt: Date }[];
  weightRecords: readonly WeightRecord[];
  weightTrend: WeightTrend;
  weightRecordDays: readonly string[];
  goals: readonly Goal[];
  dailyGuides: readonly DailyGuide[];
  expenditureEstimates: readonly ExpenditureEstimate[];
  latestWeeklyReview: WeeklyReview | undefined;
  personalNotes: readonly PersonalNote[];
};
