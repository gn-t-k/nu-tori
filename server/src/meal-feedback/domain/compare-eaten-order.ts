import type { Meal } from "../../meal/domain/meal";

type EatenMeal = Pick<Meal, "id" | "eatenAt" | "sentAt">;

export const compareEatenOrder = (a: EatenMeal, b: EatenMeal): number =>
  a.eatenAt.getTime() - b.eatenAt.getTime() ||
  a.sentAt.getTime() - b.sentAt.getTime() ||
  a.id.localeCompare(b.id);
