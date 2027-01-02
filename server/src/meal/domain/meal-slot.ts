import mealSlots from "../../../../shared/meal-slots.json";

export type MealSlot = MainMealSlot | "間食";

export type MainMealSlot = "朝" | "昼" | "夜";

export const mainMealSlots: readonly { slot: MainMealSlot; startsAt: string; endsAt: string }[] = [
  { slot: "朝", ...mealSlots.breakfast },
  { slot: "昼", ...mealSlots.lunch },
  { slot: "夜", ...mealSlots.dinner },
];

export const computeMealSlot = (localTime: string): MealSlot =>
  mainMealSlots.find(({ startsAt, endsAt }) => startsAt <= localTime && localTime < endsAt)?.slot ??
  "間食";

export const findPassedMainSlots = (localTime: string): MealSlot[] =>
  mainMealSlots.filter(({ endsAt }) => endsAt <= localTime).map(({ slot }) => slot);
