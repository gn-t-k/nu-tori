import { addDays } from "../../src/domain/add-days";
import type { MealSearchQuery, MealSearchResult } from "../../src/meal/domain/search-meals";
import type { ReplyLookups } from "../../src/reply/domain/reply-lookups";
import { evalNutrients } from "./eval-days";

// 探す仕組みは真似ず、期待どおりの条件で探したときにだけ、場面の記録を返す
export type PastMeals = {
  firstDay: string;
  lastDay: string;
  word: string | undefined;
  found: MealSearchResult;
};

export const createEvalLookups = (pastMeals: PastMeals | undefined): ReplyLookups => ({
  searchMeals: (query) =>
    pastMeals !== undefined && asksFor(pastMeals, query) ? pastMeals.found : nothingFound,
});

const asksFor = (
  { firstDay, lastDay, word }: PastMeals,
  { days, words }: MealSearchQuery,
): boolean =>
  days.firstDay <= firstDay &&
  lastDay <= days.lastDay &&
  (word === undefined ? words.length === 0 : words.some((asked) => word.includes(asked)));

const nothingFound: MealSearchResult = {
  matchedMealCount: 0,
  matchedDayCount: 0,
  recordedDayCount: 0,
  mealWithoutDishesCount: 0,
  newestMeals: [],
};

const meal = (
  eatenAt: string,
  dishNames: readonly string[],
  ...nutrients: [number, number, number, number]
): MealSearchResult["newestMeals"][number] => ({
  eatenAt,
  estimation: "settled",
  dishNames,
  nutrients: evalNutrients(...nutrients),
});

const today = "2026-10-10";

export const evalPastMeals = {
  curry: {
    firstDay: "2026-09-19",
    lastDay: today,
    word: "カレーライス",
    found: {
      matchedMealCount: 2,
      matchedDayCount: 2,
      recordedDayCount: 41,
      mealWithoutDishesCount: 0,
      newestMeals: [
        meal("2026-09-19T19:20", ["カレーライス", "福神漬け"], 780, 21, 26, 112),
        meal("2026-08-30T12:40", ["カレーライス"], 720, 19, 24, 104),
      ],
    },
  },
  friedFood: {
    firstDay: addDays(today, -29),
    lastDay: today,
    word: "鶏の唐揚げ",
    found: {
      matchedMealCount: 5,
      matchedDayCount: 5,
      recordedDayCount: 26,
      mealWithoutDishesCount: 0,
      newestMeals: [
        meal("2026-10-08T21:00", ["唐揚げ", "ビール", "枝豆"], 980, 42, 46, 52),
        meal("2026-10-02T12:30", ["アジフライ", "ご飯"], 710, 27, 25, 92),
        meal("2026-09-27T19:00", ["とんかつ", "キャベツ", "ご飯"], 930, 36, 41, 98),
        meal("2026-09-20T12:20", ["天ぷらそば"], 640, 22, 18, 92),
        meal("2026-09-14T19:30", ["鶏の唐揚げ", "ご飯"], 800, 35, 31, 90),
      ],
    },
  },
  lastSaturdayNight: {
    firstDay: "2026-10-03",
    lastDay: "2026-10-03",
    word: undefined,
    found: {
      matchedMealCount: 1,
      matchedDayCount: 1,
      recordedDayCount: 1,
      mealWithoutDishesCount: 0,
      newestMeals: [
        meal(
          "2026-10-03T19:15",
          ["ぶりの照り焼き", "ほうれん草のおひたし", "ご飯"],
          690,
          36,
          24,
          80,
        ),
      ],
    },
  },
  noEel: {
    firstDay: "2026-01-01",
    lastDay: today,
    word: "うなぎの蒲焼き",
    found: {
      matchedMealCount: 0,
      matchedDayCount: 0,
      recordedDayCount: 38,
      mealWithoutDishesCount: 4,
      newestMeals: [],
    },
  },
} as const satisfies Record<string, PastMeals>;
