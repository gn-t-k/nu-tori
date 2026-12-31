import type { AiUtterance } from "../../../ai-utterance/domain/ai-utterance";
import type { NutrientName } from "../../../domain/food-composition/nutrient-name";
import { type DaySituation, judgeDaySituation } from "../../../day-situation/domain";
import { findDailyGuideForDay } from "../../../daily-guide/domain/find-daily-guide-for-day";
import { addDays } from "../../../domain/add-days";
import { computeCalendarDay } from "../../../domain/compute-calendar-day";
import { computeCalendarDayInTimeZone } from "../../../domain/compute-calendar-day-in-time-zone";
import { computeUtcOffsetSeconds } from "../../../domain/compute-utc-offset-seconds";
import { findEarliest } from "../../../domain/find-earliest";
import { formatLocalDateTime } from "../../../domain/format-local-date-time";
import { computeNutrientTotal } from "../../../ingredient/domain/compute-nutrient-total";
import { markIncomplete } from "../../../ingredient/domain/mark-incomplete";
import type { NutrientAmount } from "../../../ingredient/domain/nutrient-amount";
import { computeMealsNutrientTotal } from "../../../meal/domain/compute-meals-nutrient-total";
import { formatEatenAt } from "../../../meal/domain/format-eaten-at";
import { listUnrepeatableDishNames } from "../../../meal/domain/list-unrepeatable-dish-names";
import type { MealContents } from "../../../meal/domain/meal-contents";
import { type RecentMealDay, selectRecentMeals } from "../../../meal/domain/select-recent-meals";
import { computeGoalDirection } from "../../../goal/domain/compute-goal-direction";
import { computeGoalPace } from "../../../goal/domain/compute-goal-pace";
import { computeDayOfWeek } from "../../../domain/compute-day-of-week";
import type {
  ReplyContextNutrients,
  ReplyContext,
  ReplyContextDaySituation,
  ReplyContextGoal,
  ReplyContextStructuredValues,
  ReplyContextWeeklyReview,
  ReplyContextWindowEntry,
} from "../reply-context";
import { listCorrectableMeals } from "./list-correctable-meals";
import type { ReplyContextSource } from "./reply-context-source";
import { replyContextSpan } from "./reply-context-span";

export const assembleReplyContext = (source: ReplyContextSource): ReplyContext => {
  const { sentText } = source;
  const toWallClock = (instant: Date): string =>
    formatLocalDateTime(instant, computeUtcOffsetSeconds(instant, sentText.timeZone));
  const sentByThen = (instant: Date): boolean => instant.getTime() <= sentText.sentAt.getTime();
  return {
    window: assembleWindow(source, toWallClock),
    structuredValues: assembleStructuredValues(
      {
        ...source,
        weightRecords: source.weightRecords.filter(({ measuredAt }) => sentByThen(measuredAt)),
      },
      toWallClock,
    ),
    newUtterance: { at: toWallClock(sentText.sentAt), body: sentText.body },
  };
};

// 窓に入れる発言の数と時間。始まりは段で動かし、末尾にだけ足していく（キャッシュを効かせるため）
const maximumWindowUtterances = 20;
const windowUtteranceStep = 10;
const windowMilliseconds = replyContextSpan.windowHours * 60 * 60 * 1000;
const windowStartStepMilliseconds = 6 * 60 * 60 * 1000;

const assembleWindow = (
  { sentText, sentTexts, meals, mealFeedbacks, weightRecords }: ReplyContextSource,
  toWallClock: (instant: Date) => string,
): ReplyContextWindowEntry[] => {
  const earliest =
    Math.ceil((sentText.sentAt.getTime() - windowMilliseconds) / windowStartStepMilliseconds) *
    windowStartStepMilliseconds;
  const isInWindowTime = (instant: Date): boolean =>
    instant.getTime() >= earliest && instant.getTime() <= sentText.sentAt.getTime();

  const utterances = sentTexts
    .filter(
      (other) =>
        other.sentText.id !== sentText.id &&
        other.replyRequest !== undefined &&
        isInWindowTime(other.sentText.sentAt),
    )
    .toSorted(
      (a, b) =>
        a.sentText.sentAt.getTime() - b.sentText.sentAt.getTime() ||
        a.sentText.id.localeCompare(b.sentText.id),
    )
    .flatMap(({ sentText: other, replyRequest }) => {
      const at = other.sentAt;
      const aiUtterance = replyRequest?.aiUtterance;
      return [
        { at, entry: { type: "user_utterance", at: toWallClock(at), body: other.body } as const },
        ...(aiUtterance === undefined
          ? []
          : [
              {
                at,
                entry: {
                  type: "ai_utterance",
                  at: toWallClock(at),
                  body: aiUtterance.body,
                } as const,
              },
            ]),
      ];
    });
  const start =
    utterances.length <= maximumWindowUtterances
      ? 0
      : Math.ceil((utterances.length - maximumWindowUtterances) / windowUtteranceStep) *
        windowUtteranceStep;
  const windowUtterances = utterances.slice(start);
  const feedbacks = mealFeedbacks
    .filter(({ writtenAt }) => isInWindowTime(writtenAt))
    .toSorted(
      (a, b) => a.writtenAt.getTime() - b.writtenAt.getTime() || a.mealId.localeCompare(b.mealId),
    );
  const windowStart = findEarliest([
    windowUtterances[0]?.at,
    ...(start === 0 ? [feedbacks[0]?.writtenAt] : []),
  ]);
  if (windowStart === undefined) {
    return [];
  }
  const isInWindow = (instant: Date): boolean =>
    instant.getTime() >= windowStart.getTime() && instant.getTime() <= sentText.sentAt.getTime();

  const records = [
    ...meals
      .filter(({ meal }) => isInWindow(meal.sentAt))
      .map(({ meal, dishes }) => ({
        at: meal.sentAt,
        entry: {
          type: "meal_recorded",
          at: toWallClock(meal.sentAt),
          mealId: meal.id,
          eatenAt: formatEatenAt(meal),
          dishNames: dishes.map(({ dish }) => dish.name),
        } as const,
      })),
    ...feedbacks
      .filter(({ writtenAt }) => isInWindow(writtenAt))
      .map(({ mealId, body, writtenAt }) => ({
        at: writtenAt,
        entry: { type: "meal_feedback", at: toWallClock(writtenAt), mealId, body } as const,
      })),
    ...weightRecords
      .filter(({ measuredAt, imported }) => imported === undefined && isInWindow(measuredAt))
      .map(({ measuredAt, weightKg }) => ({
        at: measuredAt,
        entry: { type: "weight_recorded", at: toWallClock(measuredAt), weightKg } as const,
      })),
  ].toSorted((a, b) => a.at.getTime() - b.at.getTime());

  // 同じ時刻なら発言を先に置く（toSorted は安定）
  return [...windowUtterances, ...records]
    .toSorted((a, b) => a.at.getTime() - b.at.getTime())
    .map(({ entry }) => entry);
};

const assembleStructuredValues = (
  {
    sentText,
    sentTexts,
    showsMealCorrections,
    meals,
    daySource,
    weightRecords,
    weightTrend,
    personalNotes,
    ...goalSource
  }: ReplyContextSource,
  toWallClock: (instant: Date) => string,
): ReplyContextStructuredValues => {
  const today = computeCalendarDayInTimeZone(sentText.sentAt, sentText.timeZone);
  const mealsOn = (calendarDay: string): readonly MealContents[] =>
    meals.filter(
      ({ meal }) => computeCalendarDay(meal.eatenAt, meal.eatenAtUtcOffsetSeconds) === calendarDay,
    );
  const recentMeals = selectRecentMeals(meals, sentText);
  const recentMealsOn = (wantedDay: RecentMealDay): readonly MealContents[] =>
    recentMeals.filter(({ day }) => day === wantedDay).map(({ contents }) => contents);

  const todayMeals = recentMealsOn("today");
  const daySituation = selectDaySituation(judgeDaySituation(daySource));
  const lastWeightRecord = weightRecords
    .toSorted((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime())
    .at(-1);

  return {
    sentAt: { at: toWallClock(sentText.sentAt), dayOfWeek: computeDayOfWeek(today) },
    todayMeals: todayMeals.map(({ meal, estimation, dishes }) => ({
      mealId: meal.id,
      eatenAt: formatEatenAt(meal),
      estimation,
      dishes: dishes.map(({ dish, ingredients, keepsOnlyAddedIngredients }) => ({
        name: dish.name,
        quantity:
          dish.quantity === undefined
            ? undefined
            : { value: dish.quantity.value, unit: dish.quantity.unit },
        nutrients: computeNutrients((nutrient) => {
          const total = computeNutrientTotal(ingredients, nutrient);
          return keepsOnlyAddedIngredients ? markIncomplete(total) : total;
        }),
      })),
    })),
    todayNutrients:
      todayMeals.length === 0 ? undefined : computeTodayNutrients(todayMeals, daySituation),
    daySituation,
    yesterdayMeals: recentMealsOn("yesterday").map(({ meal, dishes }) => ({
      mealId: meal.id,
      eatenAt: formatEatenAt(meal),
      dishNames: dishes.map(({ dish }) => dish.name),
    })),
    unrepeatableMeals: meals
      .map((contents) => ({
        eatenAt: formatEatenAt(contents.meal),
        dishNames: listUnrepeatableDishNames(contents),
      }))
      .filter(({ dishNames }) => dishNames.length > 0),
    previousDays: Array.from({ length: replyContextSpan.previousDayCount }, (_, index) => {
      const calendarDay = addDays(today, index - replyContextSpan.previousDayCount);
      const dayMeals = mealsOn(calendarDay);
      return dayMeals.length === 0
        ? { calendarDay, recorded: false as const }
        : {
            calendarDay,
            recorded: true as const,
            nutrients: computeDayNutrients(dayMeals),
          };
    }),
    weeklyWeightTrend: Array.from({ length: 4 }, (_, index) => {
      const firstDay = addDays(today, index * 7 - 27);
      const lastDay = addDays(firstDay, 6);
      return {
        firstDay,
        lastDay,
        trendKg: weightTrend
          .filter(({ calendarDay }) => calendarDay >= firstDay && calendarDay <= lastDay)
          .at(-1)?.trendKg,
      };
    }),
    lastWeightRecord:
      lastWeightRecord === undefined
        ? undefined
        : { at: toWallClock(lastWeightRecord.measuredAt), weightKg: lastWeightRecord.weightKg },
    goal: assembleGoal({ ...goalSource, weightTrend }, today),
    personalNotes: personalNotes.map(({ body }) => body),
    correctableMeals: showsMealCorrections
      ? listCorrectableMeals(recentMeals, findPreviousAiUtterance(sentText, sentTexts))
      : undefined,
  };
};

const findPreviousAiUtterance = (
  sentText: ReplyContextSource["sentText"],
  sentTexts: ReplyContextSource["sentTexts"],
): AiUtterance | undefined =>
  sentTexts
    .filter(
      (other) =>
        other.sentText.id !== sentText.id &&
        other.replyRequest !== undefined &&
        other.sentText.sentAt.getTime() <= sentText.sentAt.getTime(),
    )
    .toSorted((a, b) => a.sentText.sentAt.getTime() - b.sentText.sentAt.getTime())
    .at(-1)?.replyRequest?.aiUtterance;

type GoalSource = Pick<
  ReplyContextSource,
  | "goals"
  | "dailyGuides"
  | "expenditureEstimates"
  | "latestWeeklyReview"
  | "weightTrend"
  | "weightRecordDays"
>;

const assembleGoal = (source: GoalSource, today: string): ReplyContextGoal | undefined => {
  const { expenditureEstimates } = source;
  const found = findGoalDailyGuideForDay(source, today);
  if (found === undefined) {
    return undefined;
  }
  const { goal, dailyGuide } = found;
  const expenditureEstimate = expenditureEstimates
    .filter(({ effectiveOn }) => effectiveOn <= today)
    .toSorted(
      (a, b) =>
        a.effectiveOn.localeCompare(b.effectiveOn) ||
        a.estimatedAt.getTime() - b.estimatedAt.getTime(),
    )
    .at(-1);
  return {
    direction: computeGoalDirection(goal),
    deadlineOn: goal.weightChange?.deadlineOn,
    targetWeightKg: goal.targetWeightKg,
    dailyGuide:
      dailyGuide === undefined
        ? undefined
        : {
            energyKcal: dailyGuide.energyKcal,
            proteinG: dailyGuide.proteinG,
            fatG: dailyGuide.fatG,
            carbohydrateG: dailyGuide.carbohydrateG,
          },
    expenditureKcal: expenditureEstimate?.expenditureKcal,
    latestWeeklyReview: assembleLatestWeeklyReview(source, goal.id),
    pace: computeGoalPace({
      goal,
      judgedOn: today,
      weightTrend: source.weightTrend,
      weightRecordDays: source.weightRecordDays,
    }),
  };
};

const findGoalDailyGuideForDay = (
  { goals, dailyGuides }: Pick<ReplyContextSource, "goals" | "dailyGuides">,
  calendarDay: string,
) =>
  findDailyGuideForDay(
    calendarDay,
    goals.map((goal) => ({ ...goal, endedOn: goal.closure?.endedOn })),
    dailyGuides,
  );

const assembleLatestWeeklyReview = (
  source: GoalSource,
  goalId: string,
): ReplyContextWeeklyReview | undefined => {
  const review = source.latestWeeklyReview;
  if (review === undefined) {
    return undefined;
  }
  const { effectiveOn, outcome } = review;
  if (outcome.type === "deferred") {
    return outcome.goalId === goalId
      ? { type: "deferred", effectiveOn, reason: outcome.reason }
      : undefined;
  }
  const findEstimate = (id: string) => source.expenditureEstimates.find((e) => e.id === id);
  const dailyGuide = source.dailyGuides.find(({ id }) => id === outcome.dailyGuideId);
  const estimate = findEstimate(outcome.expenditureEstimateId);
  const previousDailyGuide = findGoalDailyGuideForDay(source, addDays(effectiveOn, -1))?.dailyGuide;
  const previousEstimate =
    previousDailyGuide === undefined
      ? undefined
      : findEstimate(previousDailyGuide.expenditureEstimateId);
  if (
    dailyGuide?.goalId !== goalId ||
    estimate === undefined ||
    previousDailyGuide === undefined ||
    previousEstimate === undefined
  ) {
    return undefined;
  }
  return {
    type: "reviewed",
    effectiveOn,
    limitHits: dailyGuide.limitHits,
    mainReason: outcome.mainReason,
    dailyGuideChangeKcal: dailyGuide.energyKcal - previousDailyGuide.energyKcal,
    expenditureChangeKcal: estimate.expenditureKcal - previousEstimate.expenditureKcal,
  };
};

const computeNutrients = (
  compute: (nutrient: NutrientName) => NutrientAmount,
): ReplyContextNutrients => ({
  energyKcal: compute("energy_kcal"),
  proteinG: compute("protein_g"),
  fatG: compute("fat_g"),
  carbohydrateG: compute("carbohydrate_g"),
  supplementary: {
    fiber_g: compute("fiber_g"),
    salt_equivalent_g: compute("salt_equivalent_g"),
    calcium_mg: compute("calcium_mg"),
    iron_mg: compute("iron_mg"),
    potassium_mg: compute("potassium_mg"),
    magnesium_mg: compute("magnesium_mg"),
    vitamin_a_ug: compute("vitamin_a_ug"),
    vitamin_b1_mg: compute("vitamin_b1_mg"),
    vitamin_b2_mg: compute("vitamin_b2_mg"),
    vitamin_c_mg: compute("vitamin_c_mg"),
    vitamin_d_ug: compute("vitamin_d_ug"),
  },
});

const selectDaySituation = ({
  unrecordedSlots,
  dayTotal,
  guide,
  upcoming,
}: DaySituation): ReplyContextDaySituation => ({ unrecordedSlots, dayTotal, guide, upcoming });

const computeTodayNutrients = (
  todayMeals: readonly MealContents[],
  { dayTotal }: ReplyContextDaySituation,
): ReplyContextNutrients => ({
  ...computeDayNutrients(todayMeals),
  ...(dayTotal === undefined
    ? {}
    : {
        energyKcal: { type: "exactly", value: dayTotal.energyKcal },
        proteinG: { type: "exactly", value: dayTotal.protein },
        fatG: { type: "exactly", value: dayTotal.fat },
        carbohydrateG: { type: "exactly", value: dayTotal.carbohydrate },
      }),
});

const computeDayNutrients = (meals: readonly MealContents[]): ReplyContextNutrients =>
  computeNutrients((nutrient) => computeMealsNutrientTotal(meals, nutrient));
