export type MealSlot = MainMealSlot | "間食";

export type MainMealSlot = "朝" | "昼" | "夜";

export const mainMealSlots: readonly { slot: MainMealSlot; startsAt: string; endsAt: string }[] = [
  { slot: "朝", startsAt: "04:00", endsAt: "10:30" },
  { slot: "昼", startsAt: "10:30", endsAt: "15:00" },
  { slot: "夜", startsAt: "17:00", endsAt: "24:00" },
];

export const computeMealSlot = (localTime: string): MealSlot =>
  mainMealSlots.find(({ startsAt, endsAt }) => startsAt <= localTime && localTime < endsAt)?.slot ??
  "間食";

export const findUpcomingMainSlots = (localTime: string): MealSlot[] =>
  mainMealSlots.filter(({ startsAt }) => startsAt > localTime).map(({ slot }) => slot);

export const findPassedMainSlots = (localTime: string): MealSlot[] =>
  mainMealSlots.filter(({ endsAt }) => endsAt <= localTime).map(({ slot }) => slot);
