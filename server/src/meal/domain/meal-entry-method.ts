export type MealEntryMethod = PhotoMealEntryMethod | "written" | "usual_dish" | "read_by_plugin";

export type PhotoMealEntryMethod = "captured" | "picked";

export const isPhotoMealEntryMethod = (value: string): value is PhotoMealEntryMethod =>
  value === "captured" || value === "picked";
