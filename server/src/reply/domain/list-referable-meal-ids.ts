import type { RecordId } from "../../domain/record-id";
import type { ReplyContext } from "./reply-context";

export const listReferableMealIds = (context: ReplyContext): ReadonlySet<RecordId> =>
  new Set<RecordId>([
    ...context.structuredValues.todayMeals.map(({ mealId }) => mealId),
    ...context.structuredValues.yesterdayMeals.map(({ mealId }) => mealId),
    ...context.window.flatMap((entry) => (entry.type === "meal_recorded" ? [entry.mealId] : [])),
  ]);
