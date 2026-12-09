import { addDays } from "../../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../../domain/compute-calendar-day-in-time-zone";
import { computeUtcOffsetSeconds } from "../../../domain/compute-utc-offset-seconds";
import { millisecondsPerDay } from "../../../domain/milliseconds-per-day";
import { computeDailyRepresentativeWeights } from "../../../weight-record/domain/compute-daily-representative-weights";
import { usualWeighingTimeRangeDays } from "./usual-weighing-time-range-days";

export const learnUsualWeighingTime = (input: {
  weightRecords: readonly { id: string; measuredAt: Date; timeZone: string }[];
  now: Date;
  timeZone: string;
}): number | undefined => {
  const today = computeCalendarDayInTimeZone(input.now, input.timeZone);
  const firstDay = addDays(today, -(usualWeighingTimeRangeDays - 1));
  const minutes = computeDailyRepresentativeWeights(input.weightRecords.filter(hasClockTime))
    .filter(({ calendarDay }) => firstDay <= calendarDay && calendarDay <= today)
    .map(({ weightRecord }) => computeMinuteOfDay(weightRecord.measuredAt, weightRecord.timeZone))
    .toSorted((a, b) => a - b);
  if (minutes.length < minimumDays) {
    return undefined;
  }
  return roundToStep(computeMedian(minutes));
};

const minimumDays = 3;
const stepMinutes = 5;
const minutesPerDay = 24 * 60;
const millisecondsPerMinute = 60 * 1000;

// 日付だけを持つ記録をヘルスケアに 0:00 で書くアプリ（MacroFactor）があり、その時刻は測った時刻ではない。
// 材料に入れると、いつもの時刻が 0:00 になり、記録忘れの通知が深夜 1:00 になる（#321）。
const hasClockTime = (weightRecord: { measuredAt: Date; timeZone: string }): boolean =>
  computeMillisecondsOfDay(weightRecord.measuredAt, weightRecord.timeZone) !== 0;

const computeMinuteOfDay = (instant: Date, timeZone: string): number =>
  Math.floor(computeMillisecondsOfDay(instant, timeZone) / millisecondsPerMinute);

const computeMillisecondsOfDay = (instant: Date, timeZone: string): number => {
  const localMilliseconds = instant.getTime() + computeUtcOffsetSeconds(instant, timeZone) * 1000;
  return ((localMilliseconds % millisecondsPerDay) + millisecondsPerDay) % millisecondsPerDay;
};

const computeMedian = (sorted: readonly number[]): number => {
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle];
  const lower = sorted.length % 2 === 0 ? sorted[middle - 1] : upper;
  if (upper === undefined || lower === undefined) {
    throw new Error("中央値を出す値が無い");
  }
  return (lower + upper) / 2;
};

const roundToStep = (minute: number): number =>
  Math.min(Math.floor(minute / stepMinutes + 0.5) * stepMinutes, minutesPerDay - stepMinutes);
