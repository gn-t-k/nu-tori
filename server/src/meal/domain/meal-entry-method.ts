export type MealEntryMethod = PhotoMealEntryMethod | "written";

export type PhotoMealEntryMethod = "captured" | "picked";

export const isPhotoMealEntryMethod = (value: string): value is PhotoMealEntryMethod =>
  value === "captured" || value === "picked";
