import { addDays } from "../src/domain/add-days";
import { countDaysBetween } from "../src/domain/count-days-between";
import { computeDailyGuideEnergy } from "../src/daily-guide/domain/compute-daily-guide-energy";
import { computeRequiredPace } from "../src/daily-guide/domain/compute-required-pace";
import { computeReviewedDailyGuide } from "../src/daily-guide/domain/compute-reviewed-daily-guide";
import {
  computeActivityFactor,
  computeInitialExpenditureEstimate,
} from "../src/expenditure-estimate/domain/compute-initial-expenditure-estimate";
import { daysPerWeek } from "../src/domain/days-per-week";
import { kilocaloriesPerKilogram } from "../src/domain/kilocalories-per-kilogram";
import { computeReviewedExpenditure } from "../src/weekly-review/domain/compute-reviewed-expenditure";
import { judgeReviewWeek } from "../src/weekly-review/domain/judge-review-week";
import { computeWeightTrend } from "../src/weight-trend/domain/compute-weight-trend";

const startedOnMonday = "2026-01-05";
const startingWeightKg = 78.4;
const body = { sex: "male", heightCentimeters: 172, ageYears: 30 } as const;
const activity = { type: "level", level: "sedentary" } as const;
const targetWeightKg = 74.4;
const goalWeeks = 12;
const deadline = addDays(startedOnMonday, 7 * goalWeeks - 1);
const weeks = 4;

const trueExpenditureKcalPerKg = 27;
const trueExpenditureAt = (weightKg: number) =>
  2150 + trueExpenditureKcalPerKg * (weightKg - startingWeightKg);
const priorDayCount = 28;
const waterNoiseKg = (dayIndex: number) => {
  const x = Math.sin((dayIndex + priorDayCount + 6) * 12.9898) * 43758.5453;
  return Math.round((x - Math.floor(x) - 0.5) * 10) / 10;
};
const intakeNoiseKcal = [120, -80, 200, -150, 60, -250, 100] as const;

const round = (value: number, digits: number) => Number(value.toFixed(digits));

const priorWeights = Array.from({ length: priorDayCount }, (_, i) => ({
  calendarDay: addDays(startedOnMonday, i - priorDayCount),
  weightKg: Math.round((startingWeightKg + waterNoiseKg(i - priorDayCount)) * 10) / 10,
}));
const startingWeightTrendKg = computeWeightTrend(priorWeights).at(-1)?.trendKg;
if (startingWeightTrendKg === undefined) throw new Error("使い始める前の体重が無い");
const initial = computeInitialExpenditureEstimate({
  today: startedOnMonday,
  startedUsingOn: startedOnMonday,
  deviceEnergyIntakes: [],
  recordedEnergyIntakes: [],
  dailyWeights: priorWeights,
  startingWeightTrendKg,
  bodyData: { ...body, activity },
});
if (initial.type === "Failure") throw initial.error;
const activityFactor = computeActivityFactor(activity);
if (activityFactor === undefined) throw new Error("活動量の係数が出ない");
const daysFromStartToDeadline = countDaysBetween(startedOnMonday, deadline) + 1;
const requiredPaceKgPerDay = computeRequiredPace({
  direction: "lose",
  goalStartingWeightTrendKg: startingWeightTrendKg,
  targetWeightKg,
  weightTrendKg: startingWeightTrendKg,
  daysToDeadline: daysFromStartToDeadline,
}).kgPerDay;
const initialGuide = computeDailyGuideEnergy({
  expenditureKcal: initial.value.kcal,
  goal: { direction: "lose", startingWeightTrendKg, targetWeightKg, daysFromStartToDeadline },
});

let expenditureKcal = initial.value.kcal;
let guideKcal = initialGuide.energyKcal;
let trueWeightKg = startingWeightKg;
const days: { calendarDay: string; weightKg: number; kcal: number; trueExpenditureKcal: number }[] =
  [];
const reviews = [];
const previousWeeks: Parameters<typeof computeReviewedExpenditure>[0]["previousWeeks"][number][] =
  [];

for (let week = 0; week < weeks; week++) {
  for (const [d, intakeNoise] of intakeNoiseKcal.entries()) {
    const index = week * 7 + d;
    const kcal = guideKcal + intakeNoise;
    const trueExpenditureKcal = trueExpenditureAt(trueWeightKg);
    days.push({
      calendarDay: addDays(startedOnMonday, index),
      weightKg: Math.round((trueWeightKg + waterNoiseKg(index)) * 10) / 10,
      kcal,
      trueExpenditureKcal,
    });
    trueWeightKg += (kcal - trueExpenditureKcal) / kilocaloriesPerKilogram;
  }
  const reviewedMonday = addDays(startedOnMonday, (week + 1) * 7);
  const judgement = judgeReviewWeek({
    reviewedMonday,
    startedUsingOn: startedOnMonday,
    initialExpenditureSource: initial.value.source,
    initialExpenditureKcal: initial.value.kcal,
    dailyWeights: [
      ...priorWeights,
      ...days.map(({ calendarDay, weightKg }) => ({ calendarDay, weightKg })),
    ],
    recordedEnergyIntakes: days.map(({ calendarDay, kcal }) => ({
      calendarDay,
      kcal,
      kcalOfMainSlots: {},
    })),
    missingMealAnswers: {},
    rests: [],
  });
  if (judgement.type !== "reviewable") throw new Error(JSON.stringify(judgement));
  if (judgement.weightChangeDayCount !== daysPerWeek) {
    throw new Error(`変化を ${judgement.weightChangeDayCount} 日で測った`);
  }
  const reviewed = computeReviewedExpenditure({
    previousExpenditureKcal: expenditureKcal,
    averageEnergyIntakeKcal: judgement.averageEnergyIntakeKcal,
    recordedMealDayCount: judgement.recordedMealDayCount,
    actualWeightChangeKg: judgement.actualWeightChangeKg,
    weightChangeDayCount: judgement.weightChangeDayCount,
    initialExpenditureSource: initial.value.source,
    previousWeeks,
  });
  const guide = computeReviewedDailyGuide({
    expenditureKcal: reviewed.expenditureKcal,
    previous: { energyKcal: guideKcal, expenditureKcal },
    goal: {
      direction: "lose",
      goalStartingWeightTrendKg: startingWeightTrendKg,
      targetWeightKg,
      weightTrendKg: judgement.sundayWeightTrendKg,
      daysToDeadline: countDaysBetween(reviewedMonday, deadline) + 1,
    },
  });
  const deviationKcalPerDay =
    (kilocaloriesPerKilogram * reviewed.deviationKg) / judgement.weightChangeDayCount;
  reviews.push({
    weekFirstDay: addDays(reviewedMonday, -daysPerWeek),
    weekLastDay: addDays(reviewedMonday, -1),
    previousExpenditureKcal: expenditureKcal,
    averageEnergyIntakeKcal: judgement.averageEnergyIntakeKcal,
    recordedMealDayCount: judgement.recordedMealDayCount,
    predictedWeightChangeKg: round(reviewed.predictedWeightChangeKg, 4),
    actualWeightChangeKg: round(judgement.actualWeightChangeKg, 4),
    deviationKg: round(reviewed.deviationKg, 4),
    deviationKcalPerDay: round(Math.abs(deviationKcalPerDay), 1),
    gain: round(reviewed.gain, 4),
    adjustedKcal: round(Math.abs(deviationKcalPerDay) * reviewed.gain, 1),
    hitAdjustmentLimit: reviewed.hitAdjustmentLimit,
    expenditureKcal: reviewed.expenditureKcal,
    guideKcal: guide.energyKcal,
    limitHits: guide.limitHits,
  });
  previousWeeks.push({ type: "reviewed", recordedMealDayCount: judgement.recordedMealDayCount });
  expenditureKcal = reviewed.expenditureKcal;
  guideKcal = guide.energyKcal;
}

const trend = computeWeightTrend([
  ...priorWeights,
  ...days.map(({ calendarDay, weightKg }) => ({ calendarDay, weightKg })),
]);
const withTrend = (day: { calendarDay: string; weightKg: number }, i: number) => {
  const point = trend[i];
  if (point === undefined) throw new Error(`${day.calendarDay} の体重の傾向が無い`);
  return { calendarDay: day.calendarDay, weightKg: day.weightKg, trendKg: round(point.trendKg, 4) };
};

const plateau: { week: number; trueWeightKg: number }[] = [];
{
  let weightKg = trueWeightKg;
  for (let day = 0; day <= 7 * 104; day++) {
    if (day % 28 === 0) plateau.push({ week: weeks + day / 7, trueWeightKg: round(weightKg, 4) });
    weightKg += (guideKcal - trueExpenditureAt(weightKg)) / kilocaloriesPerKilogram;
  }
}

console.log(
  JSON.stringify(
    {
      person: {
        ...body,
        targetWeightKg,
        goalWeeks,
        daysFromStartToDeadline,
        activityFactor,
        trueExpenditureKcalPerKg,
      },
      initial: {
        kcal: initial.value.kcal,
        restingKcal: round(initial.value.kcal / activityFactor, 1),
        startingWeightTrendKg: round(startingWeightTrendKg, 4),
        requiredPaceKgPerDay: round(Math.abs(requiredPaceKgPerDay), 4),
        requiredPaceKcalPerDay: round(Math.abs(requiredPaceKgPerDay) * kilocaloriesPerKilogram, 1),
        unroundedGuideKcal: round(
          initial.value.kcal + requiredPaceKgPerDay * kilocaloriesPerKilogram,
          1,
        ),
        guideKcal: initialGuide.energyKcal,
      },
      priorDays: priorWeights.map(withTrend).slice(-14),
      days: days.map((day, i) => ({
        ...withTrend(day, priorDayCount + i),
        trueExpenditureKcal: round(day.trueExpenditureKcal, 1),
      })),
      reviews,
      plateau,
    },
    null,
    2,
  ),
);
