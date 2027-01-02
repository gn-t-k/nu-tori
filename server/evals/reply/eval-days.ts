import { unknownSupplementaryNutrients } from "../../src/reply/domain/testing/unknown-supplementary-nutrients";
import { correctableMeals } from "./correctable-meals";
import { evalMealId } from "./eval-meal-id";
import type { ReplyEvalDay } from "./judge-eval-day-situation";
import type { NutrientAmount } from "../../src/ingredient/domain/nutrient-amount";
import type {
  ReplyContextDish,
  ReplyContextGoal,
  ReplyContextNutrients,
} from "../../src/reply/domain/reply-context";

export const evalNutrients = (
  energyKcal: number,
  proteinG: number,
  fatG: number,
  carbohydrateG: number,
  supplementary: ReplyContextNutrients["supplementary"] = unknownSupplementaryNutrients,
): ReplyContextNutrients => ({
  energyKcal: { type: "exactly", value: energyKcal },
  proteinG: { type: "exactly", value: proteinG },
  fatG: { type: "exactly", value: fatG },
  carbohydrateG: { type: "exactly", value: carbohydrateG },
  supplementary,
});

const supplementary = (
  values: readonly number[],
  type: "exactly" | "at_least" = "exactly",
): ReplyContextNutrients["supplementary"] => {
  const amount = (index: number): NutrientAmount => {
    const value = values[index];
    if (value === undefined) {
      throw new Error(`栄養の値が足りない: ${index}`);
    }
    return { type, value };
  };
  return {
    fiber_g: amount(0),
    salt_equivalent_g: amount(1),
    calcium_mg: amount(2),
    iron_mg: amount(3),
    potassium_mg: amount(4),
    magnesium_mg: amount(5),
    vitamin_a_ug: amount(6),
    vitamin_b1_mg: amount(7),
    vitamin_b2_mg: amount(8),
    vitamin_c_mg: amount(9),
    vitamin_d_ug: amount(10),
  };
};

export const evalDish = (
  name: string,
  value: number,
  unit: string,
  dishNutrients: ReplyContextNutrients,
): ReplyContextDish => ({ name, quantity: { value, unit }, nutrients: dishNutrients });

export const sumEvalNutrients = (
  dishNutrients: readonly ReplyContextNutrients[],
): ReplyContextNutrients => {
  const sum = (key: "energyKcal" | "proteinG" | "fatG" | "carbohydrateG"): number =>
    dishNutrients.reduce((total, { [key]: amount }) => {
      if (amount.type !== "exactly") {
        throw new Error("今日の料理の栄養は、分かる値で書く");
      }
      return total + amount.value;
    }, 0);
  return evalNutrients(sum("energyKcal"), sum("proteinG"), sum("fatG"), sum("carbohydrateG"));
};

const richDay: ReplyEvalDay = {
  window: [
    {
      type: "user_utterance",
      at: "2026-10-07T21:05",
      body: "明日は会社の飲み会です。何に気をつければいいですか？",
      photoIds: [],
    },
    {
      type: "ai_utterance",
      at: "2026-10-07T21:05",
      body: "飲み会では、最初に枝豆や冷ややっこ、サラダのような料理を頼むと、揚げ物や締めの量を抑えやすくなります。お酒の合間に水も飲むと、食べすぎを防げます。楽しんできてくださいね。",
    },
    {
      type: "meal_recorded",
      at: "2026-10-08T07:40",
      mealId: evalMealId(101),
      eatenAt: "2026-10-08T07:40",
      dishNames: ["トースト", "目玉焼き"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-08T12:20",
      mealId: evalMealId(105),
      eatenAt: "2026-10-08T12:20",
      dishNames: ["ざるそば"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-08T23:10",
      mealId: evalMealId(106),
      eatenAt: "2026-10-08T21:00",
      dishNames: ["唐揚げ", "ビール", "枝豆"],
    },
    {
      type: "user_utterance",
      at: "2026-10-08T23:15",
      body: "飲み会で食べすぎました…",
      photoIds: [],
    },
    {
      type: "ai_utterance",
      at: "2026-10-08T23:15",
      body: "お疲れさまでした。1日多く食べても、体づくりは週の流れで見れば大丈夫です。明日はいつもどおりの食事に戻しましょう。",
    },
    {
      type: "meal_recorded",
      at: "2026-10-09T07:50",
      mealId: evalMealId(104),
      eatenAt: "2026-10-09T07:50",
      dishNames: ["ヨーグルト", "バナナ"],
    },
    { type: "weight_recorded", at: "2026-10-09T08:00", weightKg: 68.6 },
    {
      type: "meal_recorded",
      at: "2026-10-09T12:30",
      mealId: evalMealId(102),
      eatenAt: "2026-10-09T12:30",
      dishNames: ["親子丼"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-09T19:30",
      mealId: evalMealId(103),
      eatenAt: "2026-10-09T19:30",
      dishNames: ["醤油ラーメン"],
    },
    { type: "weight_recorded", at: "2026-10-10T07:30", weightKg: 68.1 },
    {
      type: "meal_recorded",
      at: "2026-10-10T07:45",
      mealId: evalMealId(111),
      eatenAt: "2026-10-10T07:45",
      dishNames: ["納豆ごはん", "豆腐とわかめの味噌汁"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-10T12:40",
      mealId: evalMealId(112),
      eatenAt: "2026-10-10T12:40",
      dishNames: ["鶏むね肉のサラダ", "鮭おにぎり"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-10T15:20",
      mealId: evalMealId(113),
      eatenAt: "2026-10-10T15:20",
      dishNames: ["プロテインバー"],
    },
    {
      type: "meal_recorded",
      at: "2026-10-10T19:10",
      mealId: evalMealId(114),
      eatenAt: "2026-10-10T19:10",
      dishNames: ["鮭の塩焼き定食"],
    },
  ],
  structuredValues: {
    sentAt: { at: "2026-10-10T19:40", dayOfWeek: "saturday" },
    todayMeals: [
      {
        mealId: evalMealId(111),
        eatenAt: "2026-10-10T07:45",
        estimation: "settled",
        dishes: [
          evalDish(
            "納豆ごはん",
            1,
            "杯",
            evalNutrients(
              340,
              12,
              5,
              60,
              supplementary([5.4, 1.2, 55, 1.9, 390, 62, 1, 0.08, 0.3, 0, 0]),
            ),
          ),
          evalDish(
            "豆腐とわかめの味噌汁",
            1,
            "杯",
            evalNutrients(
              45,
              3.5,
              1.8,
              4,
              supplementary([1.3, 1.5, 48, 0.8, 180, 30, 8, 0.04, 0.03, 1, 0]),
            ),
          ),
        ],
      },
      {
        mealId: evalMealId(112),
        eatenAt: "2026-10-10T12:40",
        estimation: "settled",
        dishes: [
          evalDish(
            "鶏むね肉のサラダ",
            1,
            "皿",
            evalNutrients(
              210,
              28,
              7,
              8,
              supplementary([2.6, 1.1, 38, 0.9, 680, 52, 95, 0.17, 0.2, 28, 0.1]),
            ),
          ),
          evalDish(
            "鮭おにぎり",
            1,
            "個",
            evalNutrients(
              190,
              6,
              1.5,
              38,
              supplementary([0.6, 1.1, 10, 0.3, 110, 18, 4, 0.05, 0.04, 0, 5.5]),
            ),
          ),
        ],
      },
      {
        mealId: evalMealId(113),
        eatenAt: "2026-10-10T15:20",
        estimation: "settled",
        dishes: [evalDish("プロテインバー", 1, "本", evalNutrients(200, 15, 8, 18))],
      },
      {
        mealId: evalMealId(114),
        eatenAt: "2026-10-10T19:10",
        estimation: "settled",
        dishes: [
          evalDish(
            "鮭の塩焼き定食",
            1,
            "食",
            evalNutrients(
              680,
              38,
              18,
              88,
              supplementary([5.2, 3.6, 95, 2.4, 980, 98, 120, 0.38, 0.42, 16, 26]),
            ),
          ),
        ],
      },
    ],
    todayNutrients: evalNutrients(
      1665,
      103,
      41,
      216,
      supplementary([15.1, 8.5, 246, 6.3, 2340, 260, 228, 0.72, 0.99, 45, 31.6], "at_least"),
    ),
    yesterdayMeals: [
      { mealId: evalMealId(104), eatenAt: "2026-10-09T07:50", dishNames: ["ヨーグルト", "バナナ"] },
      { mealId: evalMealId(102), eatenAt: "2026-10-09T12:30", dishNames: ["親子丼"] },
      { mealId: evalMealId(103), eatenAt: "2026-10-09T19:30", dishNames: ["醤油ラーメン"] },
    ],
    unrepeatableMeals: [],
    previousDays: [
      {
        calendarDay: "2026-10-03",
        recorded: true,
        nutrients: evalNutrients(
          2010,
          92,
          68,
          250,
          supplementary([13.2, 8.4, 410, 6.8, 2300, 240, 420, 0.9, 1.1, 62, 4.1], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-04",
        recorded: true,
        nutrients: evalNutrients(
          2240,
          85,
          80,
          280,
          supplementary([11.5, 10.2, 380, 6.1, 2050, 215, 310, 0.8, 1.0, 41, 3.2], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-05",
        recorded: true,
        nutrients: evalNutrients(
          1890,
          101,
          60,
          230,
          supplementary([15.8, 7.9, 520, 7.7, 2600, 270, 560, 1.1, 1.3, 88, 9.5], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-06",
        recorded: true,
        nutrients: evalNutrients(
          1950,
          96,
          62,
          240,
          supplementary([14.1, 8.8, 460, 7.2, 2450, 255, 480, 1.0, 1.2, 70, 6.3], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-07",
        recorded: true,
        nutrients: evalNutrients(
          2120,
          88,
          75,
          265,
          supplementary([12.0, 9.6, 390, 6.4, 2150, 225, 350, 0.9, 1.0, 45, 2.8], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-08",
        recorded: true,
        nutrients: evalNutrients(
          2480,
          90,
          95,
          300,
          supplementary([10.4, 11.8, 340, 6.9, 2200, 230, 280, 0.9, 1.0, 38, 2.1], "at_least"),
        ),
      },
      {
        calendarDay: "2026-10-09",
        recorded: true,
        nutrients: evalNutrients(
          1980,
          79,
          64,
          262,
          supplementary([9.8, 11.1, 430, 5.9, 1980, 205, 390, 0.7, 1.1, 30, 2.5], "at_least"),
        ),
      },
    ],
    weeklyWeightTrend: [
      { firstDay: "2026-09-13", lastDay: "2026-09-19", trendKg: 69.6 },
      { firstDay: "2026-09-20", lastDay: "2026-09-26", trendKg: 69.2 },
      { firstDay: "2026-09-27", lastDay: "2026-10-03", trendKg: 68.8 },
      { firstDay: "2026-10-04", lastDay: "2026-10-10", trendKg: 68.3 },
    ],
    lastWeightRecord: { at: "2026-10-10T07:30", weightKg: 68.1 },
    goal: undefined,
    personalNotes: [],
    correctableMeals: correctableMeals.richDay,
    userEditedMeals: [],
  },
  newUtterance: { at: "2026-10-10T19:40", body: "", photoIds: [] },
};

const sparseDay: ReplyEvalDay = {
  window: [
    {
      type: "meal_recorded",
      at: "2026-10-10T08:30",
      mealId: evalMealId(211),
      eatenAt: "2026-10-10T08:30",
      dishNames: ["カフェラテ"],
    },
  ],
  structuredValues: {
    sentAt: { at: "2026-10-10T12:15", dayOfWeek: "saturday" },
    todayMeals: [
      {
        mealId: evalMealId(211),
        eatenAt: "2026-10-10T08:30",
        estimation: "settled",
        dishes: [evalDish("カフェラテ", 1, "杯", evalNutrients(150, 6, 6, 17))],
      },
    ],
    todayNutrients: evalNutrients(150, 6, 6, 17),
    yesterdayMeals: [],
    unrepeatableMeals: [],
    previousDays: [
      { calendarDay: "2026-10-03", recorded: false },
      { calendarDay: "2026-10-04", recorded: false },
      { calendarDay: "2026-10-05", recorded: true, nutrients: evalNutrients(1820, 64, 58, 240) },
      { calendarDay: "2026-10-06", recorded: false },
      { calendarDay: "2026-10-07", recorded: false },
      { calendarDay: "2026-10-08", recorded: true, nutrients: evalNutrients(1540, 52, 50, 205) },
      { calendarDay: "2026-10-09", recorded: false },
    ],
    weeklyWeightTrend: [
      { firstDay: "2026-09-13", lastDay: "2026-09-19", trendKg: undefined },
      { firstDay: "2026-09-20", lastDay: "2026-09-26", trendKg: undefined },
      { firstDay: "2026-09-27", lastDay: "2026-10-03", trendKg: 72.5 },
      { firstDay: "2026-10-04", lastDay: "2026-10-10", trendKg: 72.3 },
    ],
    lastWeightRecord: { at: "2026-10-06T07:10", weightKg: 72.3 },
    goal: undefined,
    personalNotes: [],
    correctableMeals: correctableMeals.sparseDay,
    userEditedMeals: [],
  },
  newUtterance: { at: "2026-10-10T12:15", body: "", photoIds: [] },
};

const emptyToday: ReplyEvalDay = {
  window: [],
  structuredValues: {
    ...sparseDay.structuredValues,
    todayMeals: [],
    todayNutrients: undefined,
    correctableMeals: [],
  },
  newUtterance: sparseDay.newUtterance,
};

const richDayTotalBeforeDinner = evalNutrients(
  985,
  65,
  23,
  128,
  supplementary([9.9, 4.9, 151, 3.9, 1360, 162, 108, 0.34, 0.57, 29, 5.6], "at_least"),
);

export const evalDays = { richDay, sparseDay, emptyToday, richDayTotalBeforeDinner };

// 1日の目安は、仕様 #523 の「計算の決まり」に沿うように推定消費カロリー・期限・目標体重から逆に決めた値
export const evalGoals = {
  richLose: {
    direction: "lose",
    deadlineOn: "2026-12-31",
    targetWeightKg: 63.2,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 1600, proteinG: 100, fatG: 45, carbohydrateG: 200 },
    expenditureKcal: 2050,
    latestWeeklyReview: undefined,
    pace: undefined,
  },
  richLoseResting: {
    direction: "lose",
    deadlineOn: "2027-01-14",
    targetWeightKg: 63.2,
    restResumesOn: "2026-10-16",
    dailyGuide: { energyKcal: 2050, proteinG: 100, fatG: 55, carbohydrateG: 290 },
    expenditureKcal: 2050,
    latestWeeklyReview: undefined,
    pace: undefined,
  },
  richMaintain: {
    direction: "maintain",
    deadlineOn: undefined,
    targetWeightKg: 68.3,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 2150, proteinG: 110, fatG: 60, carbohydrateG: 290 },
    expenditureKcal: 2150,
    latestWeeklyReview: undefined,
    pace: undefined,
  },
  richGain: {
    direction: "gain",
    deadlineOn: "2026-12-31",
    targetWeightKg: 71,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 2300, proteinG: 115, fatG: 65, carbohydrateG: 315 },
    expenditureKcal: 2150,
    latestWeeklyReview: undefined,
    pace: undefined,
  },
  sparseLose: {
    direction: "lose",
    deadlineOn: "2027-03-31",
    targetWeightKg: 65.5,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 1700, proteinG: 105, fatG: 45, carbohydrateG: 220 },
    expenditureKcal: 2000,
    latestWeeklyReview: undefined,
    pace: undefined,
  },
  richLoseReviewed: {
    direction: "lose",
    deadlineOn: "2026-12-31",
    targetWeightKg: 63.2,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 1600, proteinG: 100, fatG: 45, carbohydrateG: 200 },
    expenditureKcal: 2050,
    latestWeeklyReview: {
      type: "reviewed",
      effectiveOn: "2026-10-05",
      limitHits: ["weekly_change"],
      mainReason: "balance_change",
      dailyGuideChangeKcal: -150,
      expenditureChangeKcal: -50,
    },
    pace: { status: "onTrack", actualKgPerWeek: 0.5, requiredKgPerWeek: 0.4 },
  },
  sparseLoseDeferred: {
    direction: "lose",
    deadlineOn: "2027-03-31",
    targetWeightKg: 65.5,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 1700, proteinG: 105, fatG: 45, carbohydrateG: 220 },
    expenditureKcal: 2000,
    latestWeeklyReview: { type: "deferred", effectiveOn: "2026-10-05", reason: "few_meal_records" },
    pace: { status: "inconclusive", weightRecordDayCount: 2 },
  },
  richLoseBehind: {
    direction: "lose",
    deadlineOn: "2026-11-30",
    targetWeightKg: 63.2,
    restResumesOn: undefined,
    dailyGuide: { energyKcal: 1500, proteinG: 100, fatG: 40, carbohydrateG: 185 },
    expenditureKcal: 2050,
    latestWeeklyReview: {
      type: "reviewed",
      effectiveOn: "2026-10-05",
      limitHits: ["weekly_change"],
      mainReason: "balance_change",
      dailyGuideChangeKcal: -150,
      expenditureChangeKcal: -50,
    },
    pace: { status: "behind", shortfallKg: 1.5, actualKgPerWeek: 0.5, requiredKgPerWeek: 0.7 },
  },
} as const satisfies Record<string, ReplyContextGoal>;
