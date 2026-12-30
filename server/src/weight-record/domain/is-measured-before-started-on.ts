import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { WeightRecord } from "./weight-record";

export const isMeasuredBeforeStartedOn = (
  { measuredAt, timeZone }: Pick<WeightRecord, "measuredAt" | "timeZone">,
  startedOn: string | undefined,
): boolean =>
  startedOn !== undefined && computeCalendarDayInTimeZone(measuredAt, timeZone) < startedOn;
