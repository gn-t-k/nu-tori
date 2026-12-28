import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { Meal } from "./meal";

export const formatEatenAt = (meal: Meal): string =>
  formatLocalDateTime(meal.eatenAt, meal.eatenAtUtcOffsetSeconds);
