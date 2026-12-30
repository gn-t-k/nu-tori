import { computeUtcOffsetSeconds } from "../compute-utc-offset-seconds";
import { formatLocalDateTime } from "../format-local-date-time";

// 「2026-12-30T08:15」の形の現地の日時を時刻にする。形が違うか、無い日時なら undefined
export const parseLocalDateTime = (localDateTime: string, timeZone: string): Date | undefined => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u.test(localDateTime)) {
    return undefined;
  }
  const wallClockAsUtc = new Date(`${localDateTime}:00Z`);
  if (
    Number.isNaN(wallClockAsUtc.getTime()) ||
    formatLocalDateTime(wallClockAsUtc, 0) !== localDateTime
  ) {
    return undefined;
  }
  const subtractOffsetAt = (instant: Date): Date =>
    new Date(wallClockAsUtc.getTime() - computeUtcOffsetSeconds(instant, timeZone) * 1000);
  // 時差は時刻から決まるので、仮の時刻の時差で近い時刻を出し、その時刻の時差で決め直す（夏時間の境目のため）
  return subtractOffsetAt(subtractOffsetAt(wallClockAsUtc));
};
