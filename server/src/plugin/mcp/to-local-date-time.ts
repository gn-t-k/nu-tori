import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { formatLocalDateTime } from "../../domain/format-local-date-time";

export const toLocalDateTime = (instant: Date, timeZone: string): string =>
  formatLocalDateTime(instant, computeUtcOffsetSeconds(instant, timeZone));

export const describeLocalDateTime = (localDateTime: string): string =>
  localDateTime.replace("T", " ");
