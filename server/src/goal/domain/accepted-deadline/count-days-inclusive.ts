import { countDaysBetween } from "../../../domain/count-days-between";

export const countDaysInclusive = (fromDay: string, toDay: string): number =>
  countDaysBetween(fromDay, toDay) + 1;
