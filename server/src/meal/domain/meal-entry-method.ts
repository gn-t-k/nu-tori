export type MealEntryMethod = PhotoMealEntryMethod | "written" | "usual_dish";

export type PhotoMealEntryMethod = "captured" | "picked";

export const isPhotoMealEntryMethod = (value: string): value is PhotoMealEntryMethod =>
  value === "captured" || value === "picked";
