import type { DailyGuide } from "../../../daily-guide/domain/daily-guide";
import type { Dish } from "../../../dish/domain/dish";
import { generateRecordId, type RecordId, recordIdSchema } from "../../../domain/record-id";
import type { ExpenditureEstimate } from "../../../expenditure-estimate/domain/expenditure-estimate";
import type { Goal } from "../../../goal/domain/goal";
import type { Ingredient, NewIngredient } from "../../../ingredient/domain/ingredient";
import type { Meal } from "../../../meal/domain/meal";
import type { SentText } from "../../../sent-text/domain/sent-text";
import type { WeeklyReview } from "../../../weekly-review/domain/weekly-review";
import type { WeightRecord } from "../../../weight-record/domain/weight-record";
import type { MealEstimationProgress } from "../../../meal/domain/meal-contents";

export const buildReplyContextRecords = {
  id: (n: number): RecordId =>
    recordIdSchema.parse(`00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`),

  records: (
    overrides: Partial<ReplyContextRecords> & Pick<ReplyContextRecords, "sentText">,
  ): ReplyContextRecords => ({
    showsMealCorrections: false,
    sentTexts: [],
    meals: [],
    mealFeedbacks: [],
    weightRecords: [],
    goals: [],
    dailyGuides: [],
    expenditureEstimates: [],
    weeklyReviews: [],
    ...overrides,
  }),

  sentText: (n: number, sentAt: string, body = `文章${n}`): SentText => ({
    id: buildReplyContextRecords.id(n),
    body,
    sentAt: new Date(sentAt),
    timeZone: "Asia/Tokyo",
  }),

  conversation: (
    n: number,
    sentAt: string,
    reply?: string,
    replyMealIds: readonly RecordId[] = [],
  ): RecordedSentText => ({
    sentText: buildReplyContextRecords.sentText(n, sentAt),
    classification: { type: "conversation", replyBody: reply, replyMealIds },
  }),

  mealText: (n: number, sentAt: string, body: string): RecordedSentText => ({
    sentText: buildReplyContextRecords.sentText(n, sentAt, body),
    classification: { type: "meal" },
  }),

  meal: (
    n: number,
    eatenAt: string,
    dishes: readonly RecordedDish[] = [],
    sentAt = eatenAt,
  ): RecordedMeal => ({
    meal: {
      id: buildReplyContextRecords.id(n),
      eatenAt: new Date(eatenAt),
      eatenAtUtcOffsetSeconds: 9 * 60 * 60,
      sentAt: new Date(sentAt),
      sentTimeZone: "Asia/Tokyo",
      entryMethod: "captured",
      photoIds: [buildReplyContextRecords.id(n + 5000)],
      sentTextId: undefined,
    },
    estimation: "settled",
    dishes,
  }),

  dish: (
    name: string,
    ingredients: readonly RecordedIngredient[],
    quantity: { quantity: number; unit: string } = { quantity: 1, unit: "杯" },
  ): RecordedDish => ({ id: generateRecordId(), name, estimatedQuantity: quantity, ingredients }),

  ingredient: (
    name: string,
    grams: number,
    nutrients: Ingredient["nutrients"],
  ): RecordedIngredient => ({
    id: generateRecordId(),
    name,
    quantity: grams,
    unit: "g",
    edibleGramsPerUnit: 1,
    nutrientSource: { type: "food_composition", foodNumber: "11221" },
    nutrients,
  }),

  weightRecord: (
    n: number,
    measuredAt: string,
    weightKg: number,
    imported?: WeightRecord["imported"],
  ): WeightRecord => ({
    id: buildReplyContextRecords.id(n),
    weightKg,
    measuredAt: new Date(measuredAt),
    timeZone: "Asia/Tokyo",
    version: 1,
    imported,
  }),

  weightRecordOn: (n: number, calendarDay: string, weightKg: number): WeightRecord =>
    buildReplyContextRecords.weightRecord(n, `${calendarDay}T00:00:00Z`, weightKg),

  goal: (
    n: number,
    startedOn: string,
    {
      targetWeightKg,
      weightChange,
      achievement,
      closure,
    }: Pick<Goal, "targetWeightKg" | "weightChange"> &
      Partial<Pick<Goal, "achievement" | "closure">>,
  ): Goal => ({
    id: buildReplyContextRecords.id(n),
    startedOn,
    startingWeightTrendKg: 72,
    targetWeightKg,
    decidedAt: new Date(`${startedOn}T03:00:00Z`),
    timeZone: "Asia/Tokyo",
    weightChange,
    achievement,
    deadlineConfirmation: undefined,
    closure,
  }),

  dailyGuide: (
    n: number,
    { goalId, expenditureEstimateId }: Pick<DailyGuide, "goalId" | "expenditureEstimateId">,
    effectiveOn: string,
    energyKcal: number,
    limitHits: DailyGuide["limitHits"] = [],
  ): DailyGuide => ({
    id: buildReplyContextRecords.id(n),
    goalId,
    expenditureEstimateId,
    effectiveOn,
    energyKcal,
    proteinG: 105,
    fatG: 55,
    carbohydrateG: 270,
    limitHits,
  }),

  expenditureEstimate: (
    n: number,
    effectiveOn: string,
    expenditureKcal: number,
  ): ExpenditureEstimate => ({
    id: buildReplyContextRecords.id(n),
    effectiveOn,
    expenditureKcal,
    estimatedAt: new Date(`${effectiveOn}T03:00:00Z`),
    initialSource: undefined,
  }),

  mealFeedback: (
    mealN: number,
    writtenAt: string,
    body: string,
  ): ReplyContextRecords["mealFeedbacks"][number] => ({
    mealId: buildReplyContextRecords.id(mealN),
    body,
    writtenAt: new Date(writtenAt),
  }),

  weeklyReview: (
    n: number,
    effectiveOn: string,
    outcome: WeeklyReview["outcome"],
  ): WeeklyReview => ({
    id: buildReplyContextRecords.id(n),
    effectiveOn,
    reviewedAt: new Date(`${effectiveOn}T00:00:00Z`),
    timeZone: "Asia/Tokyo",
    outcome,
  }),
};

type ReplyContextRecords = {
  sentText: SentText;
  showsMealCorrections: boolean;
  sentTexts: readonly RecordedSentText[];
  meals: readonly RecordedMeal[];
  mealFeedbacks: readonly { mealId: RecordId; body: string; writtenAt: Date }[];
  weightRecords: readonly WeightRecord[];
  goals: readonly Goal[];
  dailyGuides: readonly DailyGuide[];
  expenditureEstimates: readonly ExpenditureEstimate[];
  weeklyReviews: readonly WeeklyReview[];
};

type RecordedSentText = {
  sentText: SentText;
  classification:
    | {
        type: "conversation";
        replyBody: string | undefined;
        replyMealIds: readonly RecordId[];
      }
    | { type: "meal" };
};

export type RecordedMeal = {
  meal: Meal;
  estimation: MealEstimationProgress;
  dishes: readonly RecordedDish[];
};

type RecordedDish = Pick<Dish, "id" | "name"> & {
  estimatedQuantity: { quantity: number; unit: string };
  ingredients: readonly RecordedIngredient[];
};

type RecordedIngredient = Omit<NewIngredient, "dishId" | "estimationId" | "positionInDish">;
