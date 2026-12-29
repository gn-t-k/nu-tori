import { computeCalendarDay } from "../../domain/compute-calendar-day";
import type { Meal } from "./meal";

export const computeEatenDay = ({
  eatenAt,
  eatenAtUtcOffsetSeconds,
}: Pick<Meal, "eatenAt" | "eatenAtUtcOffsetSeconds">): string =>
  computeCalendarDay(eatenAt, eatenAtUtcOffsetSeconds);
