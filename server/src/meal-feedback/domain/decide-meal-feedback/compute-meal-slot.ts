export type MealSlot = "朝" | "昼" | "間食" | "夜";

export const computeMealSlot = (localTime: string): MealSlot => {
  if (localTime < "04:00") {
    return "間食";
  }
  if (localTime < "10:30") {
    return "朝";
  }
  if (localTime < "15:00") {
    return "昼";
  }
  return localTime < "17:00" ? "間食" : "夜";
};
