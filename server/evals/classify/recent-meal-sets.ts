import type { ClassificationMeal } from "../../src/reply/domain/conversation-provider";

const settled = (
  day: ClassificationMeal["day"],
  eatenAt: string,
  dishes: Readonly<Record<string, readonly string[]>>,
): ClassificationMeal => ({
  day,
  eatenAt,
  estimation: "settled",
  dishes: Object.entries(dishes).map(([name, ingredientNames]) => ({ name, ingredientNames })),
});

const ramenLastNight = settled("yesterday", "2026-10-09T19:30", {
  醤油ラーメン: ["麺", "スープ", "チャーシュー"],
});

export const recentMealSets = {
  full_day: [
    ramenLastNight,
    settled("today", "2026-10-10T07:45", {
      納豆ごはん: ["ご飯", "納豆"],
      味噌汁: ["豆腐", "わかめ"],
    }),
    settled("today", "2026-10-10T12:20", {
      カレーライス: ["ご飯", "カレー", "福神漬け"],
      ポテトサラダ: ["じゃがいも", "マヨネーズ"],
    }),
    settled("today", "2026-10-10T19:10", {
      唐揚げ: ["鶏もも肉", "油"],
      ピザ: ["生地", "チーズ"],
    }),
  ],
  ramen_and_breakfast: [
    ramenLastNight,
    settled("today", "2026-10-10T07:45", { ヨーグルト: [], トースト: [] }),
  ],
  only_awaiting: [
    { day: "today", eatenAt: "2026-10-10T12:20", estimation: "awaiting", dishes: [] },
  ],
} as const satisfies Record<string, readonly ClassificationMeal[]>;

export type RecentMealSet = keyof typeof recentMealSets;

export const isRecentMealSet = (value: unknown): value is RecentMealSet =>
  typeof value === "string" && Object.hasOwn(recentMealSets, value);
